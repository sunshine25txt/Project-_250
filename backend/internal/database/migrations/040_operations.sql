CREATE TABLE timetable_entries (
    id SERIAL PRIMARY KEY,
    class_id INT NOT NULL REFERENCES classes(id),
    subject_id INT NOT NULL REFERENCES curriculum_courses(id),
    teacher_id INT NOT NULL REFERENCES users(id),
    room TEXT NOT NULL CHECK (length(btrim(room)) BETWEEN 1 AND 50),
    weekday SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
    start_minute SMALLINT NOT NULL CHECK (start_minute BETWEEN 0 AND 1439),
    end_minute SMALLINT NOT NULL CHECK (end_minute BETWEEN 1 AND 1440 AND end_minute > start_minute),
    archived_at TIMESTAMPTZ
);
CREATE INDEX timetable_entries_class_idx ON timetable_entries (class_id, weekday, start_minute) WHERE archived_at IS NULL;
CREATE INDEX timetable_entries_teacher_idx ON timetable_entries (teacher_id, weekday) WHERE archived_at IS NULL;
CREATE INDEX timetable_entries_room_idx ON timetable_entries (lower(room), weekday) WHERE archived_at IS NULL;

ALTER TABLE announcements
    ADD COLUMN audience TEXT NOT NULL DEFAULT 'all' CHECK (audience IN ('all','admin','teacher','student')),
    ADD COLUMN archived_at TIMESTAMPTZ,
    ADD COLUMN updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
UPDATE announcements SET category = 'General' WHERE category IS NULL;
UPDATE announcements SET created_at = updated_at WHERE created_at IS NULL;
UPDATE announcements SET updated_at = created_at;
UPDATE announcements a SET archived_at = CURRENT_TIMESTAMP
FROM users author
WHERE a.author_id = author.id AND (author.email, a.title, a.content) IN (
    ('admin@school.com', 'Fall Semester Midterm Examination Schedule',
     'Midterm examinations will commence on October 20th. Please check the timetable posted on the main board or with your course instructors.'),
    ('marcus.chen@school.com', 'Annual Science & Tech Fair 2026',
     'Registrations are now open for all high school projects. Submissions are due by November 5th. Great prizes and mentorship opportunities await!'),
    ('admin@school.com', 'Library Extended Hours During Exams',
     'The central library will remain open until 9:00 PM on weekdays throughout the upcoming examination fortnight.')
);
ALTER TABLE announcements ALTER COLUMN category SET NOT NULL, ALTER COLUMN created_at SET NOT NULL;
CREATE INDEX announcements_active_idx ON announcements (created_at DESC, id DESC) WHERE archived_at IS NULL;
CREATE TABLE announcement_reads (
    announcement_id INT NOT NULL REFERENCES announcements(id),
    user_id INT NOT NULL REFERENCES users(id),
    read_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (announcement_id, user_id)
);

CREATE TABLE admissions (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL,
    phone VARCHAR(30) NOT NULL DEFAULT '',
    date_of_birth DATE,
    gender VARCHAR(30) NOT NULL DEFAULT '',
    father_name VARCHAR(100) NOT NULL DEFAULT '',
    mother_name VARCHAR(100) NOT NULL DEFAULT '',
    guardian_phone VARCHAR(30) NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','admitted')),
    student_id INT UNIQUE REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK ((status = 'admitted') = (student_id IS NOT NULL))
);
CREATE UNIQUE INDEX admissions_open_email_idx ON admissions (lower(email)) WHERE status IN ('pending','approved');

CREATE TABLE teacher_attendance (
    teacher_id INT NOT NULL REFERENCES users(id),
    date DATE NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('present','absent','late','excused')),
    marked_by INT NOT NULL REFERENCES users(id),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (teacher_id, date)
);
CREATE INDEX teacher_attendance_date_idx ON teacher_attendance (date, teacher_id);

CREATE TABLE leave_requests (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id),
    starts_on DATE NOT NULL,
    ends_on DATE NOT NULL CHECK (ends_on >= starts_on),
    reason TEXT NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 1000),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
    reviewed_by INT REFERENCES users(id),
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX leave_requests_user_idx ON leave_requests (user_id, starts_on, ends_on) WHERE status <> 'rejected';

CREATE TABLE attendance_corrections (
    id SERIAL PRIMARY KEY,
    attendance_id INT NOT NULL REFERENCES attendance(id),
    requested_by INT NOT NULL REFERENCES users(id),
    original_updated_at TIMESTAMPTZ NOT NULL,
    original_status VARCHAR(20) NOT NULL,
    new_status VARCHAR(20) NOT NULL CHECK (new_status IN ('present','absent','late','excused')),
    reason TEXT NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 1000),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
    reviewed_by INT REFERENCES users(id),
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (original_status <> new_status)
);
CREATE UNIQUE INDEX corrections_open_attendance_idx ON attendance_corrections (attendance_id) WHERE status = 'pending';
CREATE INDEX corrections_requester_idx ON attendance_corrections (requested_by, created_at DESC);
