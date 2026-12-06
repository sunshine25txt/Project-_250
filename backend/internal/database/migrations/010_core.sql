ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS date_of_birth DATE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS gender VARCHAR(32) NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS father_name VARCHAR(100) NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS mother_name VARCHAR(100) NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS guardian_phone VARCHAR(30) NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS address TEXT NOT NULL DEFAULT '';
CREATE UNIQUE INDEX users_email_normalized_key ON users (lower(btrim(email)));

CREATE TABLE IF NOT EXISTS semesters (
    id SERIAL PRIMARY KEY,
    year_no INT NOT NULL CHECK (year_no BETWEEN 1 AND 10),
    term_no INT NOT NULL CHECK (term_no IN (1, 2)),
    name VARCHAR(80) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE(year_no, term_no)
);

INSERT INTO semesters(year_no, term_no, name)
SELECT (grade + 1) / 2, 1 + (grade - 1) % 2, 'Class ' || grade
FROM generate_series(1, 10) AS grade
ON CONFLICT (year_no, term_no) DO NOTHING;

UPDATE semesters SET name = 'Class ' || ((year_no - 1) * 2 + term_no), is_active = FALSE
WHERE year_no <= 5 AND name LIKE 'Year %';

CREATE TABLE IF NOT EXISTS curriculum_courses (
    id SERIAL PRIMARY KEY,
    semester_id INT NOT NULL REFERENCES semesters(id) ON DELETE RESTRICT,
    course_code VARCHAR(24) NOT NULL,
    title VARCHAR(180) NOT NULL,
    theory_hours INT NOT NULL DEFAULT 0 CHECK (theory_hours >= 0),
    lab_hours INT NOT NULL DEFAULT 0 CHECK (lab_hours >= 0),
    credits NUMERIC(4,1) NOT NULL DEFAULT 0 CHECK (credits >= 0),
    prerequisite TEXT NOT NULL DEFAULT '',
    is_option BOOLEAN NOT NULL DEFAULT FALSE
);

ALTER TABLE curriculum_courses ADD COLUMN IF NOT EXISTS academic_group VARCHAR(40) NOT NULL DEFAULT 'General';
ALTER TABLE curriculum_courses ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
ALTER TABLE curriculum_courses DROP CONSTRAINT IF EXISTS curriculum_courses_semester_id_fkey;
ALTER TABLE curriculum_courses ADD CONSTRAINT curriculum_courses_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES semesters(id) ON DELETE RESTRICT;

CREATE TABLE IF NOT EXISTS student_semesters (
    student_id INT PRIMARY KEY REFERENCES users(id) ON DELETE RESTRICT,
    semester_id INT NOT NULL REFERENCES semesters(id) ON DELETE RESTRICT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE student_semesters ADD COLUMN IF NOT EXISTS academic_group VARCHAR(40) NOT NULL DEFAULT 'General';
ALTER TABLE student_semesters ADD COLUMN IF NOT EXISTS roll_number VARCHAR(30) NOT NULL DEFAULT '';
ALTER TABLE student_semesters ADD COLUMN IF NOT EXISTS section VARCHAR(20) NOT NULL DEFAULT 'A';
ALTER TABLE student_semesters ADD COLUMN IF NOT EXISTS optional_subject VARCHAR(120) NOT NULL DEFAULT '';
ALTER TABLE student_semesters DROP CONSTRAINT IF EXISTS student_semesters_student_id_fkey;
ALTER TABLE student_semesters ADD CONSTRAINT student_semesters_student_id_fkey FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE RESTRICT;

CREATE TABLE academic_years (
    id SERIAL PRIMARY KEY,
    name VARCHAR(80) NOT NULL UNIQUE,
    starts_on DATE NOT NULL,
    ends_on DATE NOT NULL,
    CHECK (ends_on >= starts_on),
    EXCLUDE USING gist (daterange(starts_on, ends_on, '[]') WITH &&)
);

CREATE TABLE academic_periods (
    id SERIAL PRIMARY KEY,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
    term_no INT NOT NULL CHECK (term_no BETWEEN 1 AND 4),
    name VARCHAR(80) NOT NULL,
    starts_on DATE NOT NULL,
    ends_on DATE NOT NULL,
    status VARCHAR(12) NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'active', 'closed')),
    UNIQUE(academic_year_id, term_no),
    CHECK (ends_on >= starts_on),
    EXCLUDE USING gist (daterange(starts_on, ends_on, '[]') WITH &&)
);
CREATE UNIQUE INDEX academic_periods_single_active ON academic_periods(status) WHERE status = 'active';

ALTER TABLE classes ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
ALTER TABLE classes ADD COLUMN IF NOT EXISTS academic_period_id INT REFERENCES academic_periods(id) ON DELETE RESTRICT;
ALTER TABLE classes ADD COLUMN IF NOT EXISTS curriculum_level_id INT REFERENCES semesters(id) ON DELETE RESTRICT;
CREATE INDEX classes_teacher ON classes(teacher_id);
CREATE UNIQUE INDEX active_period_class_name_section ON classes(academic_period_id, lower(btrim(name)), lower(btrim(section))) WHERE archived_at IS NULL;

UPDATE classes AS c SET curriculum_level_id = s.id
FROM semesters AS s
WHERE lower(btrim(c.name)) = lower(s.name) AND s.year_no <= 5;

CREATE TABLE class_subjects (
    class_id INT NOT NULL REFERENCES classes(id) ON DELETE RESTRICT,
    subject_id INT NOT NULL REFERENCES curriculum_courses(id) ON DELETE RESTRICT,
    PRIMARY KEY (class_id, subject_id)
);
CREATE INDEX class_subjects_subject ON class_subjects(subject_id);

ALTER TABLE enrollments ADD COLUMN starts_on DATE;
ALTER TABLE enrollments ADD COLUMN ends_on DATE;
ALTER TABLE enrollments ADD COLUMN academic_group VARCHAR(40) NOT NULL DEFAULT 'General';
ALTER TABLE enrollments ADD COLUMN roll_number VARCHAR(30) NOT NULL DEFAULT '';
ALTER TABLE enrollments ADD COLUMN optional_subject VARCHAR(120) NOT NULL DEFAULT '';
UPDATE enrollments e SET starts_on = LEAST(COALESCE(e.enrolled_at::date, CURRENT_DATE),
    (SELECT MIN(a.date) FROM attendance a WHERE a.class_id=e.class_id AND a.student_id=e.student_id));
UPDATE enrollments e SET academic_group=ss.academic_group, roll_number=ss.roll_number, optional_subject=ss.optional_subject
FROM student_semesters ss, classes c
WHERE ss.student_id=e.student_id AND c.id=e.class_id AND c.curriculum_level_id=ss.semester_id;
ALTER TABLE enrollments ALTER COLUMN starts_on SET NOT NULL;
ALTER TABLE enrollments ALTER COLUMN starts_on SET DEFAULT CURRENT_DATE;
ALTER TABLE enrollments ADD CONSTRAINT valid_enrollment_dates CHECK (ends_on IS NULL OR ends_on >= starts_on);
ALTER TABLE enrollments DROP CONSTRAINT IF EXISTS enrollments_class_id_student_id_key;
CREATE UNIQUE INDEX enrollments_open_membership ON enrollments(class_id, student_id) WHERE ends_on IS NULL;
CREATE INDEX enrollments_student_dates ON enrollments(student_id, starts_on, ends_on);
CREATE INDEX enrollments_class_dates ON enrollments(class_id, starts_on, ends_on);

ALTER TABLE attendance ADD COLUMN enrollment_id INT REFERENCES enrollments(id) ON DELETE RESTRICT;
ALTER TABLE attendance ADD COLUMN updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
UPDATE attendance a SET enrollment_id = e.id FROM enrollments e WHERE e.class_id=a.class_id AND e.student_id=a.student_id;
ALTER TABLE enrollments ADD CONSTRAINT enrollment_record_identity UNIQUE (id, class_id, student_id);
ALTER TABLE attendance ADD CONSTRAINT attendance_enrollment_identity FOREIGN KEY (enrollment_id,class_id,student_id)
    REFERENCES enrollments(id,class_id,student_id) ON DELETE RESTRICT;
CREATE INDEX attendance_student_date ON attendance(student_id, date DESC);
CREATE INDEX attendance_class_date ON attendance(class_id, date);
CREATE INDEX grades_student ON grades(student_id, graded_at DESC);
CREATE INDEX grades_class ON grades(class_id);

ALTER TABLE enrollments DROP CONSTRAINT IF EXISTS enrollments_class_id_fkey, DROP CONSTRAINT IF EXISTS enrollments_student_id_fkey;
ALTER TABLE enrollments ADD CONSTRAINT enrollments_class_id_fkey FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE RESTRICT,
    ADD CONSTRAINT enrollments_student_id_fkey FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE RESTRICT;
ALTER TABLE attendance DROP CONSTRAINT IF EXISTS attendance_class_id_fkey, DROP CONSTRAINT IF EXISTS attendance_student_id_fkey;
ALTER TABLE attendance ADD CONSTRAINT attendance_class_id_fkey FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE RESTRICT,
    ADD CONSTRAINT attendance_student_id_fkey FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE RESTRICT;
ALTER TABLE grades DROP CONSTRAINT IF EXISTS grades_class_id_fkey, DROP CONSTRAINT IF EXISTS grades_student_id_fkey;
ALTER TABLE grades ADD CONSTRAINT grades_class_id_fkey FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE RESTRICT,
    ADD CONSTRAINT grades_student_id_fkey FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE RESTRICT;
ALTER TABLE fee_invoices DROP CONSTRAINT IF EXISTS fee_invoices_student_id_fkey;
ALTER TABLE fee_invoices ADD CONSTRAINT fee_invoices_student_id_fkey FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE RESTRICT;
ALTER TABLE fee_invoices ADD COLUMN IF NOT EXISTS semester_id INT REFERENCES semesters(id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS idx_fee_invoices_student ON fee_invoices(student_id, created_at DESC);

CREATE TABLE audit_logs (
    id BIGSERIAL PRIMARY KEY,
    actor_id INT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    action VARCHAR(80) NOT NULL,
    entity_type VARCHAR(40) NOT NULL,
    entity_id INT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
