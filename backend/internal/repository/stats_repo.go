package repository

import (
	"context"

	"school-management-backend/internal/models"
)

const attendanceTotals = `
	COUNT(*) FILTER (WHERE a.status='present') AS present,
	COUNT(*) FILTER (WHERE a.status='absent') AS absent,
	COUNT(*) FILTER (WHERE a.status='late') AS late,
	COUNT(*) FILTER (WHERE a.status='excused') AS excused,
	COUNT(a.status) AS total
`

func (r *OperationsRepository) Dashboard(ctx context.Context, actor *models.JWTClaims, date string, periodID int) (*models.SchoolStats, error) {
	stats := new(models.SchoolStats)
	err := r.db.QueryRow(ctx, `
		WITH scope_classes AS (
			SELECT c.id, c.name, c.section, p.starts_on, p.ends_on FROM classes c
			LEFT JOIN academic_periods p ON p.id=c.academic_period_id
			WHERE ($4=0 AND (p.id IS NULL OR p.starts_on<=$3::date AND p.ends_on>=$3::date-6) OR p.id=$4)
			AND (c.archived_at IS NULL OR $4>0)
			AND ($2='admin' OR $2='teacher' AND c.teacher_id=$1 OR $2='student' AND EXISTS (
				SELECT 1 FROM enrollments e WHERE e.class_id=c.id AND e.student_id=$1
					AND e.starts_on<=$3::date AND (e.ends_on IS NULL OR e.ends_on>$3::date-6)))
		),
		roster AS (
			SELECT DISTINCT c.id AS class_id, e.student_id FROM scope_classes c
			JOIN enrollments e ON e.class_id=c.id
			WHERE e.starts_on<=$3::date AND (e.ends_on IS NULL OR e.ends_on>$3::date)
			AND (c.starts_on IS NULL OR $3::date BETWEEN c.starts_on AND c.ends_on)
			AND ($2<>'student' OR e.student_id=$1)
		),
		a AS MATERIALIZED (
			SELECT a.class_id,a.student_id,a.date,a.status FROM attendance a
			JOIN scope_classes c ON c.id=a.class_id
			WHERE a.date BETWEEN $3::date-6 AND $3::date AND ($2<>'student' OR a.student_id=$1)
			AND (c.starts_on IS NULL OR a.date BETWEEN c.starts_on AND c.ends_on)
		),
		class_summary AS (
			SELECT c.id,concat_ws(' · ',c.name,NULLIF(c.section,'')) AS name,`+attendanceTotals+`
			FROM scope_classes c JOIN a ON a.class_id=c.id AND a.date=$3::date
			GROUP BY c.id,c.name,c.section ORDER BY c.name,c.section,c.id
		),
		trend AS (
			SELECT to_char(d.day,'YYYY-MM-DD') AS day,`+attendanceTotals+`
			FROM generate_series(($3::date-6)::timestamp,$3::date::timestamp,interval '1 day') AS d(day)
			LEFT JOIN a ON a.date=d.day::date GROUP BY d.day ORDER BY d.day
		),
		sheet_progress AS (
			SELECT roster.class_id, COUNT(a.status)=COUNT(*) AS complete
			FROM roster LEFT JOIN a ON a.class_id=roster.class_id AND a.student_id=roster.student_id AND a.date=$3::date
			GROUP BY roster.class_id
			HAVING COUNT(a.status)>0 OR EXISTS(
				SELECT 1 FROM timetable_entries t JOIN classes c ON c.id=t.class_id
				JOIN academic_periods p ON p.id=c.academic_period_id
				WHERE t.class_id=roster.class_id AND t.archived_at IS NULL AND t.weekday=extract(dow FROM $3::date)
					AND $3::date BETWEEN p.starts_on AND p.ends_on)
		),
		low_attendance AS (
			SELECT u.id, u.name, concat_ws(' · ',c.name,NULLIF(c.section,'')) AS class_name,
				COUNT(*) FILTER (WHERE a.status='absent') AS days_missed,
				ROUND(100.0 * COUNT(*) FILTER (WHERE a.status IN ('present','late')) /
					NULLIF(COUNT(*) FILTER(WHERE a.status<>'excused'),0),1) AS rate
			FROM a JOIN users u ON u.id=a.student_id JOIN scope_classes c ON c.id=a.class_id
			WHERE $2 IN ('admin','teacher') GROUP BY u.id,c.id,c.name,c.section
			HAVING COUNT(*) FILTER (WHERE a.status IN ('present','late')) < 0.75 * COUNT(*) FILTER (WHERE a.status<>'excused')
			ORDER BY rate,u.name,u.id,c.id LIMIT 8
		)
		SELECT CASE WHEN $2='admin' AND $4=0 THEN (SELECT COUNT(*) FROM users WHERE role='student' AND is_active AND archived_at IS NULL)
			ELSE (SELECT COUNT(DISTINCT student_id) FROM roster) END,
			CASE WHEN $2='admin' THEN (SELECT COUNT(*) FROM users WHERE role='teacher' AND is_active AND archived_at IS NULL) ELSE 0 END,
			(SELECT COUNT(*) FROM scope_classes c
			 WHERE (c.starts_on IS NULL OR $3::date BETWEEN c.starts_on AND c.ends_on)
			 AND ($2<>'student' OR EXISTS(SELECT 1 FROM roster WHERE class_id=c.id))),
			(SELECT row_to_json(d) FROM (SELECT `+attendanceTotals+` FROM a WHERE date=$3::date) d),
			(SELECT row_to_json(w) FROM (SELECT `+attendanceTotals+` FROM a) w),
			CASE WHEN $2='admin' THEN (SELECT COUNT(*) FROM teacher_attendance WHERE date=$3::date AND status IN ('present','late')) ELSE 0 END,
			(SELECT COUNT(*) FROM sheet_progress),
			(SELECT COUNT(*) FROM sheet_progress WHERE complete),
			COALESCE((SELECT json_agg(trend ORDER BY trend.day) FROM trend),'[]'),
			COALESCE((SELECT json_agg(class_summary ORDER BY name,id) FROM class_summary),'[]'),
			COALESCE((SELECT json_agg(low_attendance ORDER BY rate,name,id) FROM low_attendance),'[]')
	`, actor.UserID, actor.Role, date, periodID).Scan(
		&stats.TotalStudents, &stats.TotalTeachers, &stats.TotalClasses, &stats.Daily, &stats.Weekly,
		&stats.TeachersPresent, &stats.ExpectedSheets, &stats.SubmittedSheets, &stats.WeeklyTrend, &stats.ClassAttendance, &stats.LowAttendance)
	return stats, err
}

func (r *OperationsRepository) Report(ctx context.Context, actor *models.JWTClaims, from, until string, classID, periodID int, includeSchool bool) (*models.SchoolReport, error) {
	report := new(models.SchoolReport)
	err := r.db.QueryRow(ctx, `
		WITH classes_in_scope AS (
			SELECT id,name,section FROM classes c
			WHERE ($3=0 OR c.id=$3) AND ($4=0 OR c.academic_period_id=$4)
			   AND ($3>0 OR $4>0 OR c.archived_at IS NULL)
			   AND ($6='admin' OR $6='teacher' AND c.teacher_id=$5)
		),
		attendance_summary AS (
			SELECT c.id,concat_ws(' · ',c.name,NULLIF(c.section,'')) AS name,`+attendanceTotals+`
			FROM classes_in_scope c JOIN attendance a ON a.class_id=c.id AND a.date BETWEEN $1::date AND $2::date
			GROUP BY c.id,c.name,c.section
		),
		exam_counts AS (
			SELECT x.status,COUNT(*) AS count FROM exams x JOIN classes_in_scope c ON c.id=x.class_id
			WHERE $7 AND x.exam_date BETWEEN $1::date AND $2::date GROUP BY x.status
		),
		invoices AS (
			SELECT i.id,i.amount FROM fee_invoices i LEFT JOIN fee_schedules f ON f.id=i.fee_schedule_id
			WHERE $7 AND i.created_at::date BETWEEN $1::date AND $2::date
				AND ($4=0 OR i.academic_period_id=$4)
				AND ($3=0 OR f.class_id=$3 OR f.class_id IS NULL AND EXISTS(
					SELECT 1 FROM enrollments e WHERE e.class_id=$3 AND e.student_id=i.student_id
					AND e.starts_on<=COALESCE(f.enrollment_date,i.created_at::date)
					AND (e.ends_on IS NULL OR e.ends_on>COALESCE(f.enrollment_date,i.created_at::date))))
		),
		fees_collected AS (
			SELECT COALESCE(SUM(p.amount),0)::numeric(18,2) AS amount FROM fee_payment_submissions p
			JOIN invoices i ON i.id=p.invoice_id WHERE p.status='verified'
		),
		fees_billed AS (
			SELECT COUNT(*) AS count,COALESCE(SUM(i.amount),0)::numeric(18,2) AS amount FROM invoices i
		)
		SELECT COALESCE((SELECT json_agg(s ORDER BY s.name,s.id) FROM attendance_summary s),'[]'),
			COALESCE((SELECT json_object_agg(status,count) FROM exam_counts),'{}'),
			billed.count,billed.amount::text,collected.amount::text,(billed.amount-collected.amount)::text
		FROM fees_billed billed CROSS JOIN fees_collected collected`,
		from, until, classID, periodID, actor.UserID, actor.Role, includeSchool).Scan(
		&report.Attendance, &report.ExamCounts, &report.Invoices, &report.Billed, &report.Collected, &report.Outstanding)
	return report, err
}
