CREATE TEMP TABLE demo_seed_context (
    today date NOT NULL,
    start_on date NOT NULL,
    end_on date NOT NULL,
    period_id int NOT NULL,
    actor_id int NOT NULL
) ON COMMIT DROP;

DO $$
DECLARE
    seed_end date := CURRENT_DATE;
    seed_start date := seed_end - 13;
    actor int;
    period int;
    school_year int;
    period_end date;
    term int;
BEGIN
    SELECT id INTO actor FROM users
    WHERE role='admin' AND is_active AND archived_at IS NULL ORDER BY id LIMIT 1;
    IF actor IS NULL THEN
        RAISE EXCEPTION 'Start the API and bootstrap an administrator before loading demo data';
    END IF;

    SELECT id INTO period FROM academic_periods
    WHERE status='active' AND starts_on<=seed_start AND ends_on>=seed_end;
    IF period IS NULL THEN
        IF EXISTS (SELECT 1 FROM academic_periods WHERE status='active') THEN
            RAISE EXCEPTION 'The active semester must cover the requested demo dates (% to %)', seed_start, seed_end;
        END IF;
        IF EXISTS (
            SELECT 1 FROM academic_periods WHERE starts_on<=seed_end AND ends_on>=seed_start
        ) THEN
            RAISE EXCEPTION 'A planned or closed semester overlaps the requested demo dates (% to %)', seed_start, seed_end;
        END IF;

        SELECT id,LEAST(ends_on,seed_end+90) INTO school_year,period_end
        FROM academic_years WHERE starts_on<=seed_start AND ends_on>=seed_end;
        IF school_year IS NULL THEN
            IF EXISTS (SELECT 1 FROM academic_years WHERE starts_on<=seed_end AND ends_on>=seed_start) THEN
                RAISE EXCEPTION 'The requested demo dates cross the boundary of an existing academic year';
            END IF;
            SELECT LEAST(seed_end+180,MIN(starts_on)-1) INTO period_end
            FROM academic_years WHERE starts_on>seed_end;
            INSERT INTO academic_years(name,starts_on,ends_on)
            VALUES ('Academic Year ' || seed_start,seed_start,period_end)
            RETURNING id INTO school_year;
            period_end := LEAST(period_end,seed_end+90);
        END IF;
        SELECT LEAST(period_end,MIN(starts_on)-1) INTO period_end
        FROM academic_periods WHERE starts_on>seed_end;
        SELECT n INTO term FROM generate_series(1,4) AS n
        WHERE NOT EXISTS(SELECT 1 FROM academic_periods p WHERE p.academic_year_id=school_year AND p.term_no=n)
        ORDER BY n LIMIT 1;
        IF term IS NULL THEN
            RAISE EXCEPTION 'The academic year has no free semester number for the demo';
        END IF;
        INSERT INTO academic_periods(academic_year_id,term_no,name,starts_on,ends_on,status)
        VALUES (school_year,term,'Semester',seed_start,period_end,'active')
        RETURNING id INTO period;
    END IF;

    INSERT INTO demo_seed_context VALUES (seed_end,seed_start,seed_end,period,actor);
END
$$;

CREATE TEMP TABLE demo_seed_accounts ON COMMIT DROP AS
SELECT email_prefix || '@school-practice.example.test' AS email, display_name AS name,
       role, slot, class_slot
FROM (VALUES
    ('teacher.5a','Farhana Karim','teacher',1,1),
    ('teacher.6a','Imran Chowdhury','teacher',2,2),
    ('student.5a.1','Nila Rahman','student',1,1),
    ('student.5a.2','Hasan Ahmed','student',2,1),
    ('student.5a.3','Sara Jahan','student',3,1),
    ('student.5a.4','Rafi Hossain','student',4,1),
    ('student.6a.1','Maya Islam','student',5,2),
    ('student.6a.2','Arif Khan','student',6,2),
    ('student.6a.3','Rina Das','student',7,2),
    ('student.6a.4','Tamal Roy','student',8,2)
) AS data(email_prefix,display_name,role,slot,class_slot);

INSERT INTO users (name,email,password_hash,role,date_of_birth,gender,father_name,mother_name,guardian_phone,address)
SELECT a.name,a.email,r.password_hash,a.role,
       CASE WHEN a.role='student' THEN (c.today - make_interval(years=>9+a.class_slot,months=>a.slot))::date END,
       CASE WHEN a.role='student' THEN CASE WHEN a.slot%2=1 THEN 'Female' ELSE 'Male' END ELSE '' END,
       CASE WHEN a.role='student' THEN 'Parent ' || a.slot ELSE '' END,
       CASE WHEN a.role='student' THEN 'Guardian ' || a.slot ELSE '' END,
       CASE WHEN a.role='student' THEN '+1 202-555-01' || lpad(a.slot::text,2,'0') ELSE '' END,
       CASE WHEN a.role='student' THEN 'School Campus, Sample Road' ELSE '' END
FROM demo_seed_accounts a CROSS JOIN demo_seed_request r CROSS JOIN demo_seed_context c
ON CONFLICT DO NOTHING;

CREATE TEMP TABLE demo_seed_teachers ON COMMIT DROP AS
SELECT u.id,a.slot FROM demo_seed_accounts a JOIN users u ON lower(btrim(u.email))=a.email AND u.role=a.role
WHERE a.role='teacher' AND u.is_active AND u.archived_at IS NULL;

CREATE TEMP TABLE demo_seed_students ON COMMIT DROP AS
SELECT u.id,a.slot,a.class_slot FROM demo_seed_accounts a JOIN users u ON lower(btrim(u.email))=a.email AND u.role=a.role
WHERE a.role='student' AND u.is_active AND u.archived_at IS NULL;

CREATE TEMP TABLE demo_seed_class_plan ON COMMIT DROP AS
SELECT t.slot,t.id AS teacher_id,p.period_id,s.id AS level_id,
       'Class ' || (t.slot+4) AS name,'A' AS section,
       'Room ' || (t.slot+4) || 'A' AS room
FROM demo_seed_teachers t CROSS JOIN demo_seed_context p
JOIN semesters s ON s.year_no=3 AND s.term_no=t.slot;

INSERT INTO classes(name,section,teacher_id,room,schedule,academic_period_id,curriculum_level_id)
SELECT name,section,teacher_id,room,'Sunday to Thursday',period_id,level_id FROM demo_seed_class_plan
ON CONFLICT DO NOTHING;

CREATE TEMP TABLE demo_seed_classes ON COMMIT DROP AS
SELECT c.id,p.slot,p.teacher_id,p.level_id
FROM demo_seed_class_plan p JOIN classes c ON c.academic_period_id=p.period_id
    AND c.name=p.name AND c.section=p.section AND c.teacher_id=p.teacher_id AND c.curriculum_level_id=p.level_id
WHERE c.archived_at IS NULL;

DO $$
BEGIN
    IF (SELECT count(*) FROM demo_seed_teachers)<>2 OR
       (SELECT count(*) FROM demo_seed_students)<>8 OR
       (SELECT count(*) FROM demo_seed_classes)<>2 THEN
        RAISE EXCEPTION 'An existing demo login or class has a conflicting role, assignment or archive status';
    END IF;
END
$$;

CREATE TEMP TABLE demo_seed_subject_plan ON COMMIT DROP AS
SELECT c.id AS class_id,c.slot AS class_slot,c.level_id,d.slot,d.title,
       'S' || (c.slot+4) || '-' || d.code AS code,d.theory_hours,d.lab_hours
FROM demo_seed_classes c CROSS JOIN (VALUES
    (1,'BAN','Bangla',5,0),(2,'ENG','English',5,0),
    (3,'MAT','Mathematics',5,0),(4,'SCI','Science',3,1)
) AS d(slot,code,title,theory_hours,lab_hours);

INSERT INTO curriculum_courses(semester_id,course_code,title,theory_hours,lab_hours,credits,academic_group)
SELECT DISTINCT level_id,code,title,theory_hours,lab_hours,3,'General'
FROM demo_seed_subject_plan
ON CONFLICT DO NOTHING;

CREATE TEMP TABLE demo_seed_subjects ON COMMIT DROP AS
SELECT c.id,p.class_slot,p.slot,p.class_id
FROM demo_seed_subject_plan p JOIN curriculum_courses c ON c.semester_id=p.level_id
    AND lower(btrim(c.course_code))=lower(p.code) AND c.archived_at IS NULL;

INSERT INTO class_subjects(class_id,subject_id)
SELECT class_id,id FROM demo_seed_subjects ON CONFLICT DO NOTHING;

INSERT INTO enrollments(class_id,student_id,enrolled_at,starts_on,academic_group,roll_number)
SELECT c.id,s.id,d.start_on::timestamptz,d.start_on,'General',((s.slot-1)%4+1)::text
FROM demo_seed_students s JOIN demo_seed_classes c ON c.slot=s.class_slot CROSS JOIN demo_seed_context d
WHERE NOT EXISTS(SELECT 1 FROM enrollments existing WHERE existing.student_id=s.id AND existing.class_id=c.id)
  AND NOT EXISTS (
    SELECT 1 FROM enrollments existing JOIN classes other ON other.id=existing.class_id
    WHERE existing.student_id=s.id AND other.academic_period_id=d.period_id
      AND existing.starts_on<=d.end_on AND (existing.ends_on IS NULL OR existing.ends_on>d.end_on)
  )
ON CONFLICT DO NOTHING;

WITH demo_days AS (
    SELECT c.start_on + d.day_index AS day,d.day_index
    FROM demo_seed_context c CROSS JOIN LATERAL generate_series(0,c.end_on-c.start_on) AS d(day_index)
    WHERE EXTRACT(ISODOW FROM c.start_on+d.day_index) IN (7,1,2,3,4)
), demo_register AS (
    SELECT e.id AS enrollment_id,c.id AS class_id,s.id AS student_id,d.day,
           (d.day_index*13+s.slot*17)%23 AS pattern
    FROM demo_seed_students s JOIN demo_seed_classes c ON c.slot=s.class_slot
    JOIN enrollments e ON e.class_id=c.id AND e.student_id=s.id
    JOIN demo_days d ON d.day>=e.starts_on AND (e.ends_on IS NULL OR d.day<e.ends_on)
)
INSERT INTO attendance(class_id,student_id,enrollment_id,date,status,remarks,created_at,updated_at)
SELECT class_id,student_id,enrollment_id,day,
       CASE WHEN pattern IN (0,1) THEN 'absent' WHEN pattern IN (2,3) THEN 'late'
            WHEN pattern=4 THEN 'excused' ELSE 'present' END,
       CASE WHEN pattern IN (0,1) THEN 'Absent from class'
            WHEN pattern IN (2,3) THEN 'Arrived after registration'
            WHEN pattern=4 THEN 'Approved absence' ELSE '' END,
       day+time '09:10',day+time '09:10'
FROM demo_register
ON CONFLICT(class_id,student_id,date) DO NOTHING;

INSERT INTO audit_logs(actor_id,action,entity_type,entity_id)
SELECT c.actor_id,'seed_preset','academic_period',c.period_id FROM demo_seed_context c
WHERE NOT EXISTS (
    SELECT 1 FROM audit_logs a WHERE a.action='seed_preset' AND a.entity_type='academic_period' AND a.entity_id=c.period_id
);
