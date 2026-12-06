package repository

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"school-management-backend/internal/models"
)

type UserRepository struct{ db *pgxpool.Pool }

func NewUserRepository(db *pgxpool.Pool) *UserRepository {
	return &UserRepository{db: db}
}

const directorySelect = `
	SELECT u.id,u.name,u.email,u.role,COALESCE(u.phone,'') AS phone,COALESCE(u.avatar_url,'') AS avatar_url,u.created_at,
	       COALESCE(u.date_of_birth::text,'') AS date_of_birth,u.gender,u.father_name,u.mother_name,u.guardian_phone,u.address,
	       COALESCE(placement.class_id,0) AS class_id,COALESCE(placement.curriculum_level_id,ss.semester_id,0) AS semester_id,
	       COALESCE(placement.name || ' · ' || placement.section,s.name,'') AS semester_name,
	       COALESCE(placement.academic_group,ss.academic_group,'') AS academic_group,
	       COALESCE(placement.roll_number,ss.roll_number,'') AS roll_number,
	       COALESCE(placement.section,ss.section,'') AS section,
	       COALESCE(placement.optional_subject,ss.optional_subject,'') AS optional_subject,u.archived_at
	FROM users u
	LEFT JOIN LATERAL (
		SELECT e.class_id,c.curriculum_level_id,c.name,c.section,e.academic_group,e.roll_number,
		       COALESCE(option.course_code,e.optional_subject) AS optional_subject
		FROM enrollments e JOIN classes c ON c.id=e.class_id
		LEFT JOIN academic_periods p ON p.id=c.academic_period_id
		LEFT JOIN curriculum_courses option ON option.id=e.optional_subject_id
		WHERE e.student_id=u.id AND e.starts_on<=CURRENT_DATE AND (e.ends_on IS NULL OR e.ends_on>CURRENT_DATE)
		  AND c.archived_at IS NULL AND (p.id IS NULL OR (p.status='active' AND CURRENT_DATE BETWEEN p.starts_on AND p.ends_on))
		ORDER BY e.starts_on DESC,e.id DESC LIMIT 1
	) placement ON TRUE
	LEFT JOIN student_semesters ss ON ss.student_id=u.id
	LEFT JOIN semesters s ON s.id=ss.semester_id`

func scanUser(row pgx.Row) (models.UserResponse, error) {
	var u models.UserResponse
	err := row.Scan(&u.ID, &u.Name, &u.Email, &u.Role, &u.Phone, &u.AvatarURL, &u.CreatedAt,
		&u.DateOfBirth, &u.Gender, &u.FatherName, &u.MotherName, &u.GuardianPhone, &u.Address,
		&u.ClassID, &u.SemesterID, &u.SemesterName, &u.AcademicGroup, &u.RollNumber, &u.Section, &u.OptionalSubject, &u.ArchivedAt)
	return u, err
}

func (r *UserRepository) ListDirectory(ctx context.Context, role string, teacher int, includeArchived bool) ([]models.UserResponse, error) {
	rows, err := r.db.Query(ctx, directorySelect+`
		WHERE (u.archived_at IS NULL OR $3) AND ($1='' OR u.role=$1)
		  AND (u.teacher_requested_at IS NULL OR u.role<>'student')
		  AND ($2=0 OR (u.role='student' AND EXISTS (
			SELECT 1 FROM enrollments e JOIN classes c ON c.id=e.class_id
			LEFT JOIN academic_periods p ON p.id=c.academic_period_id
			WHERE e.student_id=u.id AND c.teacher_id=$2 AND c.archived_at IS NULL
			  AND e.starts_on<=CURRENT_DATE AND (e.ends_on IS NULL OR e.ends_on>CURRENT_DATE)
			  AND (p.id IS NULL OR (p.status='active' AND CURRENT_DATE BETWEEN p.starts_on AND p.ends_on))
		))) AND ($1<>'teacher' OR u.is_active)
		ORDER BY u.archived_at IS NOT NULL,u.name,u.id`, role, teacher, includeArchived && teacher == 0)
	if err != nil {
		return nil, err
	}
	users, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (models.UserResponse, error) { return scanUser(row) })
	if teacher != 0 {
		for i := range users {
			users[i] = models.UserResponse{ID: users[i].ID, Name: users[i].Name, Role: models.RoleStudent}
		}
	}
	return users, err
}

func (r *UserRepository) GetDirectoryUser(ctx context.Context, id int) (models.UserResponse, error) {
	u, err := scanUser(r.db.QueryRow(ctx, directorySelect+" WHERE u.id=$1 AND u.archived_at IS NULL", id))
	if errors.Is(err, pgx.ErrNoRows) {
		return u, ErrNotFound
	}
	return u, err
}

func (r *UserRepository) CreateDirectoryUser(ctx context.Context, actor int, req models.CreateUserRequest, hash string) (int, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx)
	if err := lockRoster(ctx, tx); err != nil {
		return 0, err
	}
	if req.Role == models.RoleStudent && req.Section != "" {
		var correctSection bool
		if err := tx.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM classes WHERE id=$1 AND lower(section)=lower($2))", req.ClassID, req.Section).Scan(&correctSection); err != nil {
			return 0, err
		}
		if !correctSection {
			return 0, ValidationError("section must match the selected class")
		}
	}
	var id int
	err = tx.QueryRow(ctx, `
		INSERT INTO users(name,email,password_hash,role,phone,date_of_birth,gender,father_name,mother_name,guardian_phone,address)
		VALUES($1,$2,$3,$4,$5,NULLIF($6,'')::date,$7,$8,$9,$10,$11) RETURNING id`,
		req.Name, req.Email, hash, req.Role, req.Phone, req.DateOfBirth, req.Gender, req.FatherName, req.MotherName, req.GuardianPhone, req.Address).Scan(&id)
	if err != nil {
		return 0, err
	}
	if req.Role == models.RoleStudent {
		if err := moveEnrollment(ctx, tx, actor, id, req.ClassID, "", req.EnrollmentDetails, true); err != nil {
			return 0, err
		}
		if req.AdmissionID > 0 {
			tag, err := tx.Exec(ctx, `
				UPDATE admissions SET status='admitted',student_id=$1,updated_at=NOW() WHERE id=$2 AND status='approved'`,
				id, req.AdmissionID)
			if err != nil {
				return 0, err
			}
			if tag.RowsAffected() != 1 {
				return 0, ValidationError("only an approved application can be admitted")
			}
			if err := RecordAudit(ctx, tx, actor, "admit", "admission", req.AdmissionID); err != nil {
				return 0, err
			}
		}
	}
	if err := RecordAudit(ctx, tx, actor, "create", "account", id); err != nil {
		return 0, err
	}
	return id, tx.Commit(ctx)
}

func (r *UserRepository) UpdateDirectoryUser(ctx context.Context, actor, id int, req models.UpdateUserRequest) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if err := lockRoster(ctx, tx); err != nil {
		return err
	}
	var oldEmail string
	err = tx.QueryRow(ctx, "SELECT email FROM users WHERE id=$1 AND archived_at IS NULL AND role<>'admin' FOR UPDATE", id).Scan(&oldEmail)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNotFound
	}
	if err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `
		UPDATE users SET name=COALESCE($2,name),email=COALESCE($3,email),phone=COALESCE($4,phone),
			date_of_birth=CASE WHEN $5::text IS NULL THEN date_of_birth ELSE NULLIF($5,'')::date END,
			gender=COALESCE($6,gender),father_name=COALESCE($7,father_name),mother_name=COALESCE($8,mother_name),
			guardian_phone=COALESCE($9,guardian_phone),address=COALESCE($10,address),updated_at=NOW()
		WHERE id=$1`, id, req.Name, req.Email, req.Phone, req.DateOfBirth, req.Gender, req.FatherName, req.MotherName, req.GuardianPhone, req.Address); err != nil {
		return err
	}
	if req.Email != nil && *req.Email != oldEmail {
		if _, err := tx.Exec(ctx, "UPDATE auth_sessions SET revoked_at=NOW() WHERE user_id=$1 AND revoked_at IS NULL", id); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, "UPDATE password_reset_otps SET used=TRUE WHERE user_id=$1 AND NOT used", id); err != nil {
			return err
		}
	}
	if req.ClassID != nil {
		if err := moveEnrollment(ctx, tx, actor, id, *req.ClassID, "", req.EnrollmentDetails, true); err != nil {
			return err
		}
	} else if req.EnrollmentDetails != (models.EnrollmentDetails{}) {
		var classID int
		err := tx.QueryRow(ctx, `
			SELECT e.class_id FROM enrollments e JOIN classes c ON c.id=e.class_id
			LEFT JOIN academic_periods p ON p.id=c.academic_period_id
			WHERE e.student_id=$1 AND e.starts_on<=CURRENT_DATE AND (e.ends_on IS NULL OR e.ends_on>CURRENT_DATE)
			  AND c.archived_at IS NULL AND (p.id IS NULL OR (p.status='active' AND CURRENT_DATE BETWEEN p.starts_on AND p.ends_on))
			ORDER BY e.starts_on DESC,e.id DESC LIMIT 1`, id).Scan(&classID)
		if errors.Is(err, pgx.ErrNoRows) {
			return ValidationError("student has no current class enrollment")
		}
		if err != nil {
			return err
		}
		if err := moveEnrollment(ctx, tx, actor, id, classID, "", req.EnrollmentDetails, false); err != nil {
			return err
		}
	}
	if err := RecordAudit(ctx, tx, actor, "update", "account", id); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (r *UserRepository) ArchiveDirectoryUser(ctx context.Context, actor, id int) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if err := lockRoster(ctx, tx); err != nil {
		return err
	}
	tag, err := tx.Exec(ctx, "UPDATE users SET archived_at=NOW(),is_active=FALSE,updated_at=NOW() WHERE id=$1 AND role <> 'admin' AND archived_at IS NULL", id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	if _, err := tx.Exec(ctx, `
		UPDATE enrollments SET ends_on=GREATEST(starts_on,CURRENT_DATE+1)
		WHERE student_id=$1 AND (ends_on IS NULL OR ends_on > GREATEST(starts_on,CURRENT_DATE+1))`, id); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, "UPDATE auth_sessions SET revoked_at=NOW() WHERE user_id=$1 AND revoked_at IS NULL", id); err != nil {
		return err
	}
	if err := RecordAudit(ctx, tx, actor, "archive", "account", id); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (r *UserRepository) UpdateProfile(ctx context.Context, id int, name, avatarURL string) error {
	tag, err := r.db.Exec(ctx, "UPDATE users SET name=$2,avatar_url=$3,updated_at=NOW() WHERE id=$1 AND is_active AND archived_at IS NULL", id, name, avatarURL)
	if err == nil && tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return err
}
