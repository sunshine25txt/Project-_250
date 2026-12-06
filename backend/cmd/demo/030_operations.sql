-- Use the application's timetable lock and resource overlap rules.
LOCK TABLE timetable_entries IN SHARE ROW EXCLUSIVE MODE;

WITH school_days AS (
    SELECT DISTINCT dc.slot, EXTRACT(DOW FROM a.date)::int AS weekday
    FROM demo_seed_classes dc
    JOIN attendance a ON a.class_id = dc.id
    CROSS JOIN demo_seed_context ctx
    WHERE a.date BETWEEN ctx.start_on AND ctx.end_on
), planned AS (
    SELECT dc.id AS class_id, ds.id AS subject_id, dc.teacher_id, c.room, d.weekday,
           510 + 50 * ((ds.slot + d.weekday + 2) % 4) AS start_minute
    FROM school_days d
    JOIN demo_seed_classes dc ON dc.slot = d.slot
    JOIN classes c ON c.id = dc.id
    JOIN demo_seed_subjects ds ON ds.class_slot = dc.slot
), inserted AS (
    INSERT INTO timetable_entries(class_id,subject_id,teacher_id,room,weekday,start_minute,end_minute)
    SELECT p.class_id,p.subject_id,p.teacher_id,p.room,p.weekday,p.start_minute,p.start_minute + 40
    FROM planned p CROSS JOIN demo_seed_context ctx
    JOIN academic_periods requested ON requested.id = ctx.period_id
    WHERE NOT EXISTS (
        SELECT 1 FROM timetable_entries t
        WHERE t.class_id = p.class_id AND t.subject_id = p.subject_id
          AND t.teacher_id = p.teacher_id AND t.room = p.room
          AND t.weekday = p.weekday AND t.start_minute = p.start_minute
          AND t.end_minute = p.start_minute + 40
    ) AND NOT EXISTS (
        SELECT 1 FROM timetable_entries t
        JOIN classes c ON c.id = t.class_id
        JOIN academic_periods existing ON existing.id = c.academic_period_id
        WHERE t.archived_at IS NULL AND c.archived_at IS NULL AND existing.status <> 'closed'
          AND existing.starts_on <= requested.ends_on AND existing.ends_on >= requested.starts_on
          AND t.weekday = p.weekday AND t.start_minute < p.start_minute + 40 AND t.end_minute > p.start_minute
          AND (t.class_id = p.class_id OR t.teacher_id = p.teacher_id OR lower(t.room) = lower(p.room))
    )
    RETURNING id
)
INSERT INTO audit_logs(actor_id,action,entity_type,entity_id)
SELECT ctx.actor_id,'create','timetable',i.id FROM inserted i CROSS JOIN demo_seed_context ctx;

WITH dates AS (
    SELECT DISTINCT dc.teacher_id,dc.slot,a.date
    FROM demo_seed_classes dc
    JOIN attendance a ON a.class_id = dc.id
    CROSS JOIN demo_seed_context ctx
    WHERE a.date BETWEEN ctx.start_on AND ctx.end_on
), inserted AS (
    INSERT INTO teacher_attendance(teacher_id,date,status,marked_by,updated_at)
    SELECT d.teacher_id,d.date,
           CASE ((d.date - ctx.start_on + d.slot) % 9)
               WHEN 1 THEN 'late' WHEN 4 THEN 'excused' WHEN 7 THEN 'absent' ELSE 'present'
           END,
           ctx.actor_id,LEAST(NOW(),d.date + TIME '09:15')
    FROM dates d CROSS JOIN demo_seed_context ctx
    ON CONFLICT (teacher_id,date) DO NOTHING
    RETURNING teacher_id
)
INSERT INTO audit_logs(actor_id,action,entity_type,entity_id)
SELECT DISTINCT ctx.actor_id,'mark','teacher_attendance',i.teacher_id
FROM inserted i CROSS JOIN demo_seed_context ctx;

WITH notices(title,content,category,audience,day_offset) AS (
    VALUES
        ('Welcome to the school activity preview',
         'Review your class timetable and attendance. Students can check published assessment results and fee details.',
         'General','all',12),
        ('Feedback for the latest assessment',
         'Open Grades to review your published results and prepare one question for the next class.',
         'Academic','student',4),
        ('Attendance and assessment reminders',
         'Check your class register and review the assessment waiting for submission.',
         'Academic','teacher',2),
        ('Weekly school review',
         'Review the pending attendance correction, leave request, and submitted fee references.',
         'General','admin',1)
), inserted AS (
    INSERT INTO announcements(title,content,category,audience,author_id,created_at,updated_at)
    SELECT n.title,n.content,n.category,n.audience,ctx.actor_id,
           ctx.today - n.day_offset + TIME '10:00',ctx.today - n.day_offset + TIME '10:00'
    FROM notices n CROSS JOIN demo_seed_context ctx
    WHERE NOT EXISTS (SELECT 1 FROM announcements a WHERE a.title = n.title)
    RETURNING id
)
INSERT INTO audit_logs(actor_id,action,entity_type,entity_id)
SELECT ctx.actor_id,'create','announcement',i.id FROM inserted i CROSS JOIN demo_seed_context ctx;

INSERT INTO announcement_reads(announcement_id,user_id,read_at)
SELECT a.id,reader.user_id, LEAST(NOW(),a.updated_at + INTERVAL '1 hour')
FROM announcements a
CROSS JOIN (
    SELECT id AS user_id FROM demo_seed_students WHERE slot IN (1,3,5,7)
    UNION SELECT teacher_id FROM demo_seed_classes WHERE slot = 1
) AS reader
WHERE a.title = 'Welcome to the school activity preview' AND a.archived_at IS NULL
  AND a.audience = 'all' AND a.updated_at <= NOW()
ON CONFLICT (announcement_id,user_id) DO NOTHING;

WITH applicants(name,email,status,day_offset,student_id) AS (
    VALUES
        ('Applicant Rafi','rafi.admission@school-practice.example.test','pending',1,NULL::int),
        ('Applicant Nabila','nabila.admission@school-practice.example.test','approved',4,NULL::int),
        ('Applicant Omar','omar.admission@school-practice.example.test','rejected',7,NULL::int)
    UNION ALL
    SELECT u.name,u.email,'admitted',11,u.id
    FROM demo_seed_students s JOIN users u ON u.id = s.id WHERE s.slot = 1
), inserted AS (
    INSERT INTO admissions(name,email,notes,status,student_id,created_at,updated_at)
    SELECT a.name,a.email,'Application submitted for the admissions workflow.',a.status,a.student_id,
           ctx.today - a.day_offset + TIME '09:00',
           ctx.today - a.day_offset + CASE WHEN a.status = 'pending' THEN TIME '09:00' ELSE TIME '14:00' END
    FROM applicants a CROSS JOIN demo_seed_context ctx
    WHERE NOT EXISTS (
        SELECT 1 FROM admissions existing
        WHERE lower(existing.email) = lower(a.email) OR existing.student_id = a.student_id
    )
    RETURNING id,status
)
INSERT INTO audit_logs(actor_id,action,entity_type,entity_id)
SELECT ctx.actor_id,CASE WHEN i.status = 'pending' THEN 'create' ELSE i.status END,'admission',i.id
FROM inserted i CROSS JOIN demo_seed_context ctx;

-- Lock the demo accounts using the same row lock as the leave request workflow.
SELECT u.id FROM users u
WHERE EXISTS (SELECT 1 FROM demo_seed_students s WHERE s.id = u.id)
   OR EXISTS (SELECT 1 FROM demo_seed_classes c WHERE c.teacher_id = u.id)
ORDER BY u.id FOR NO KEY UPDATE;

WITH excused AS (
    SELECT a.student_id AS user_id,a.date
    FROM attendance a
    JOIN demo_seed_students s ON s.id = a.student_id
    JOIN demo_seed_classes c ON c.id = a.class_id AND c.slot = s.class_slot
    CROSS JOIN demo_seed_context ctx
    WHERE a.status = 'excused' AND a.date >= ctx.start_on + 2 AND a.date < ctx.today
    ORDER BY a.date,s.slot LIMIT 1
), requests AS (
    SELECT e.user_id,e.date AS starts_on,e.date AS ends_on,e.date - 2 AS requested_on,
           'Participation in the interschool reading event' AS reason,'approved' AS status
    FROM excused e
    UNION ALL
    SELECT c.teacher_id,ctx.today + 2,ctx.today + 2,ctx.today - 1,
           'Request to attend a teacher training session','pending'
    FROM demo_seed_classes c CROSS JOIN demo_seed_context ctx WHERE c.slot = 2
    UNION ALL
    SELECT s.id,ctx.today - 4,ctx.today - 4,ctx.today - 6,
           'Request for personal leave during an assessment','rejected'
    FROM demo_seed_students s CROSS JOIN demo_seed_context ctx WHERE s.slot = 7
), inserted AS (
    INSERT INTO leave_requests(user_id,starts_on,ends_on,reason,status,reviewed_by,reviewed_at,created_at)
    SELECT r.user_id,r.starts_on,r.ends_on,r.reason,r.status,
           CASE WHEN r.status <> 'pending' THEN ctx.actor_id END,
           CASE WHEN r.status <> 'pending' THEN r.requested_on + TIME '14:00' END,
           r.requested_on + TIME '09:00'
    FROM requests r CROSS JOIN demo_seed_context ctx
    WHERE NOT EXISTS (
        SELECT 1 FROM leave_requests l WHERE l.user_id = r.user_id AND (
            l.reason = r.reason OR (
                l.status <> 'rejected' AND r.status <> 'rejected'
                AND l.starts_on <= r.ends_on AND l.ends_on >= r.starts_on
            )
        )
    )
    RETURNING id,status
)
INSERT INTO audit_logs(actor_id,action,entity_type,entity_id)
SELECT ctx.actor_id,CASE WHEN i.status = 'pending' THEN 'request' ELSE i.status END,'leave_request',i.id
FROM inserted i CROSS JOIN demo_seed_context ctx;

WITH candidates AS (
    SELECT DISTINCT ON (c.slot) a.id,a.status AS original_status,a.updated_at,a.date,c.id AS class_id,c.teacher_id,
           CASE WHEN c.slot = 1 THEN 'Student arrival was recorded after the register closed'
                ELSE 'Requested a change after the attendance sheet was filed' END AS reason,
           CASE WHEN c.slot = 1 THEN 'pending' ELSE 'rejected' END AS status
    FROM demo_seed_classes c JOIN attendance a ON a.class_id = c.id
    JOIN demo_seed_students s ON s.id = a.student_id AND s.class_slot = c.slot
    CROSS JOIN demo_seed_context ctx
    WHERE a.status IN ('late','absent') AND a.date BETWEEN ctx.start_on AND ctx.today - 1
    ORDER BY c.slot,a.date DESC,s.slot
), inserted AS (
    INSERT INTO attendance_corrections(attendance_id,requested_by,original_updated_at,original_status,new_status,reason,
                                       status,reviewed_by,reviewed_at,created_at)
    SELECT c.id,c.teacher_id,c.updated_at,c.original_status,'present',c.reason,c.status,
           CASE WHEN c.status = 'rejected' THEN ctx.actor_id END,
           CASE WHEN c.status = 'rejected' THEN c.date + TIME '16:00' END,
           c.date + TIME '14:00'
    FROM candidates c CROSS JOIN demo_seed_context ctx
    WHERE NOT EXISTS (
        SELECT 1 FROM attendance_corrections r JOIN attendance existing ON existing.id = r.attendance_id
        WHERE (r.attendance_id = c.id AND r.status = 'pending') OR (existing.class_id = c.class_id AND r.reason = c.reason)
    )
    ON CONFLICT (attendance_id) WHERE status = 'pending' DO NOTHING
    RETURNING id,requested_by,status
)
INSERT INTO audit_logs(actor_id,action,entity_type,entity_id)
SELECT CASE WHEN i.status = 'pending' THEN i.requested_by ELSE ctx.actor_id END,
       CASE WHEN i.status = 'pending' THEN 'request' ELSE i.status END,'attendance_correction',i.id
FROM inserted i CROSS JOIN demo_seed_context ctx;
