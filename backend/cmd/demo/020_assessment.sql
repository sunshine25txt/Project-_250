-- Seed dependent records only for new exams and invoices so reruns preserve user changes.
CREATE TEMP TABLE demo_seed_new_exams (
    id int, class_id int, exam_date date, status text
) ON COMMIT DROP;

WITH plan(name, school_day, stage) AS (
    VALUES ('Week 1 progress check', 3, 'published'),
           ('Week 2 progress check', 7, 'published'),
           ('Class assessment', 8, 'review'),
           ('Classroom quiz', 10, 'draft')
), school_days AS (
    SELECT days.day::date AS exam_date, row_number() OVER (ORDER BY days.day) AS day_number
    FROM demo_seed_context ctx
    CROSS JOIN LATERAL generate_series(ctx.start_on::timestamp, ctx.end_on::timestamp, INTERVAL '1 day') AS days(day)
    WHERE extract(dow FROM days.day) BETWEEN 0 AND 4
), exams_to_add AS (
    SELECT c.id AS class_id, concat_ws(' ', c.name, NULLIF(c.section, '')) AS class_name,
           ctx.period_id, p.name, d.exam_date, ctx.actor_id,
           CASE WHEN p.stage = 'review' THEN
               CASE WHEN dc.slot = 1 THEN 'submitted' ELSE 'approved' END
           ELSE p.stage END AS status
    FROM plan p JOIN school_days d ON d.day_number = p.school_day
    CROSS JOIN demo_seed_context ctx CROSS JOIN demo_seed_classes dc
    JOIN classes c ON c.id = dc.id
), added AS (
    INSERT INTO exams (class_id, class_name, academic_period_id, name, exam_date, status, created_by,
                       created_at, submitted_at, approved_at, published_at)
    SELECT class_id, class_name, period_id, name, exam_date, status, actor_id,
           exam_date - INTERVAL '1 day',
           CASE WHEN status <> 'draft' THEN LEAST(NOW(), exam_date + INTERVAL '1 day 10 hours') END,
           CASE WHEN status IN ('approved', 'published') THEN LEAST(NOW(), exam_date + INTERVAL '2 days 9 hours') END,
           CASE WHEN status = 'published' THEN LEAST(NOW(), exam_date + INTERVAL '2 days 13 hours') END
    FROM exams_to_add
    ON CONFLICT (class_id, academic_period_id, LOWER(BTRIM(name))) DO NOTHING
    RETURNING id, class_id, exam_date, status
)
INSERT INTO demo_seed_new_exams SELECT id, class_id, exam_date, status FROM added;

INSERT INTO exam_subjects (exam_id, subject_id, subject_name, max_score)
SELECT x.id, c.id, c.title, 100
FROM demo_seed_new_exams x
JOIN demo_seed_classes dc ON dc.id = x.class_id
JOIN demo_seed_subjects ds ON ds.class_slot = dc.slot
JOIN curriculum_courses c ON c.id = ds.id;

CREATE TEMP TABLE demo_seed_exam_roster ON COMMIT DROP AS
SELECT DISTINCT ON (x.id, s.id)
       x.id AS exam_id, x.class_id, ds.slot AS student_slot,
       s.id AS student_id, s.name AS student_name, e.id AS enrollment_id
FROM demo_seed_new_exams x
JOIN demo_seed_classes dc ON dc.id = x.class_id
JOIN demo_seed_students ds ON ds.class_slot = dc.slot
JOIN users s ON s.id = ds.id
JOIN enrollments e ON e.class_id = x.class_id AND e.student_id = s.id
WHERE x.exam_date >= e.starts_on AND (e.ends_on IS NULL OR x.exam_date < e.ends_on)
ORDER BY x.id, s.id, e.starts_on DESC, e.id DESC;

INSERT INTO exam_candidates (exam_id, class_id, student_id, enrollment_id, student_name)
SELECT r.exam_id, r.class_id, r.student_id, r.enrollment_id, r.student_name
FROM demo_seed_exam_roster r JOIN demo_seed_new_exams x ON x.id = r.exam_id
WHERE x.status <> 'draft';

INSERT INTO exam_marks (exam_id, subject_id, student_id, score, max_score, recorded_by, updated_at)
SELECT x.id, s.subject_id, r.student_id,
       61 + MOD(r.student_slot * 7 + ds.slot * 5, 32)
          + LEAST(5, x.exam_date - ctx.start_on) + MOD(r.student_slot + ds.slot, 4) * 0.25,
       s.max_score, dc.teacher_id, LEAST(NOW(), x.exam_date + INTERVAL '14 hours')
FROM demo_seed_exam_roster r
JOIN demo_seed_new_exams x ON x.id = r.exam_id
JOIN demo_seed_classes dc ON dc.id = x.class_id
JOIN exam_subjects s ON s.exam_id = x.id
JOIN demo_seed_subjects ds ON ds.id = s.subject_id AND ds.class_slot = dc.slot
CROSS JOIN demo_seed_context ctx
WHERE x.status <> 'draft' OR (MOD(r.student_slot - 1, 4) < 2 AND ds.slot <= 2);

CREATE TEMP TABLE demo_seed_fee_items (
    slot int, title text, description text, amount numeric(12, 2), due_offset int
) ON COMMIT DROP;

INSERT INTO demo_seed_fee_items VALUES
    (1, 'Classroom tuition', 'Class tuition for this period.', 1250.00, -2),
    (2, 'Learning materials', 'Workbooks and classroom supplies.', 350.00, 5),
    (3, 'Activity fee', 'Contribution for class activities.', 250.00, 10);

INSERT INTO fee_schedules (academic_period_id, class_id, title, description, amount,
                           enrollment_date, due_date, created_by, created_at)
SELECT ctx.period_id, dc.id, i.title, i.description, i.amount,
       ctx.start_on + 1, ctx.end_on + i.due_offset, ctx.actor_id, ctx.start_on + INTERVAL '1 day 8 hours'
FROM demo_seed_context ctx CROSS JOIN demo_seed_classes dc CROSS JOIN demo_seed_fee_items i
ON CONFLICT (academic_period_id, COALESCE(class_id, 0), LOWER(BTRIM(title))) DO NOTHING;

CREATE TEMP TABLE demo_seed_new_invoices (
    id int, student_id int, fee_schedule_id int, amount numeric(12, 2),
    status text, payment_reference text, payment_submitted_at timestamptz, verified_at timestamptz
) ON COMMIT DROP;

WITH invoices_to_add AS (
    SELECT ds.id AS student_id, fs.*, ctx.actor_id,
           MOD(ds.slot + i.slot + 1, 3) AS stage,
           format('SCHOOL-PRACTICE-%s-%s', fs.id, ds.id) AS reference,
           ctx.start_on + INTERVAL '5 days 10 hours' AS submitted_at,
           ctx.start_on + INTERVAL '6 days 14 hours' AS reviewed_at
    FROM demo_seed_students ds
    JOIN demo_seed_classes dc ON dc.slot = ds.class_slot
    JOIN fee_schedules fs ON fs.class_id = dc.id
    JOIN demo_seed_fee_items i ON i.title = fs.title
    JOIN demo_seed_context ctx ON ctx.period_id = fs.academic_period_id
    WHERE EXISTS (
        SELECT 1 FROM enrollments e WHERE e.class_id = dc.id AND e.student_id = ds.id
          AND e.starts_on <= fs.enrollment_date
          AND (e.ends_on IS NULL OR e.ends_on > fs.enrollment_date)
    )
), added AS (
    INSERT INTO fee_invoices (student_id, title, description, amount, due_date, status,
                              academic_period_id, fee_schedule_id, created_at, payment_reference,
                              payment_submitted_at, verified_by, verified_at)
    SELECT student_id, title, description, amount, due_date,
           CASE stage WHEN 1 THEN 'verification_pending' WHEN 2 THEN 'paid' ELSE 'due' END,
           academic_period_id, id, enrollment_date + INTERVAL '1 hour',
           CASE WHEN stage = 0 THEN '' ELSE reference END,
           CASE WHEN stage <> 0 THEN submitted_at END,
           CASE WHEN stage = 2 THEN actor_id END,
           CASE WHEN stage = 2 THEN reviewed_at END
    FROM invoices_to_add
    ON CONFLICT DO NOTHING
    RETURNING id, student_id, fee_schedule_id, amount, status,
              payment_reference, payment_submitted_at, verified_at
)
INSERT INTO demo_seed_new_invoices SELECT * FROM added;

INSERT INTO fee_payment_submissions (invoice_id, reference, amount, status, submitted_at,
                                     reviewed_at, reviewed_by, review_note)
SELECT f.id, f.payment_reference, f.amount,
       CASE WHEN f.status = 'paid' THEN 'verified' ELSE 'pending' END,
       f.payment_submitted_at, f.verified_at,
       CASE WHEN f.status = 'paid' THEN ctx.actor_id END,
       CASE WHEN f.status = 'paid' THEN 'Transfer verified.' ELSE '' END
FROM demo_seed_new_invoices f CROSS JOIN demo_seed_context ctx
WHERE f.status IN ('paid', 'verification_pending')
UNION ALL
SELECT f.id, format('SCHOOL-PRACTICE-REJECTED-%s', f.id), f.amount, 'rejected',
       ctx.start_on + INTERVAL '4 days 12 hours', ctx.start_on + INTERVAL '5 days 9 hours',
       ctx.actor_id, 'Transfer could not be confirmed. Submit a new reference.'
FROM demo_seed_new_invoices f
JOIN demo_seed_students s ON s.id = f.student_id AND s.slot IN (2, 6)
CROSS JOIN demo_seed_context ctx
WHERE f.status = 'due';
