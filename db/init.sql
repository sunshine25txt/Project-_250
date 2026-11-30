-- School Management MVP Database Schema & Seed Data

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'teacher', 'student')),
    phone VARCHAR(30),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS classes (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    section VARCHAR(50) NOT NULL,
    teacher_id INT REFERENCES users(id) ON DELETE SET NULL,
    room VARCHAR(50),
    schedule VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS enrollments (
    id SERIAL PRIMARY KEY,
    class_id INT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    student_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    enrolled_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(class_id, student_id)
);

CREATE TABLE IF NOT EXISTS attendance (
    id SERIAL PRIMARY KEY,
    class_id INT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    student_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('present', 'absent', 'late', 'excused')),
    remarks TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(class_id, student_id, date)
);

CREATE TABLE IF NOT EXISTS grades (
    id SERIAL PRIMARY KEY,
    class_id INT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    student_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assignment_name VARCHAR(100) NOT NULL,
    score NUMERIC(5,2) NOT NULL,
    max_score NUMERIC(5,2) NOT NULL DEFAULT 100.00,
    graded_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS announcements (
    id SERIAL PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    category VARCHAR(50) DEFAULT 'General',
    author_id INT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Seed Accounts:
-- Passwords:
-- admin@school.com   -> admin123
-- teachers           -> teacher123
-- students           -> student123
-- bcrypt hashes generated with cost 12
INSERT INTO users (id, name, email, password_hash, role, phone) VALUES
(1, 'Dr. Eleanor Vance', 'admin@school.com', '$2b$12$XDzZsbQ7Hpn5OwFXzVD20O3ZZrAE3WzK.edgub.wafngZnl0zrvnm', 'admin', '+1 (555) 010-0001'),
(2, 'Prof. Sarah Smith', 'sarah.smith@school.com', '$2b$12$Z9EppxcXhijEuej1AgfbB./e/gdDrn8PoRabwkwCBCg3VVgrNtBce', 'teacher', '+1 (555) 010-0002'),
(3, 'Dr. Marcus Chen', 'marcus.chen@school.com', '$2b$12$Z9EppxcXhijEuej1AgfbB./e/gdDrn8PoRabwkwCBCg3VVgrNtBce', 'teacher', '+1 (555) 010-0003'),
(4, 'Ms. Emily Blunt', 'emily.blunt@school.com', '$2b$12$Z9EppxcXhijEuej1AgfbB./e/gdDrn8PoRabwkwCBCg3VVgrNtBce', 'teacher', '+1 (555) 010-0004'),
(5, 'Alex Morgan', 'alex.morgan@school.com', '$2b$12$h6a7mtkIKhxCAgV1DivMfuYCxPwGVgl1pbw.iCXvoJuyuiqbx6Jle', 'student', '+1 (555) 010-0005'),
(6, 'Liam Wilson', 'liam.wilson@school.com', '$2b$12$h6a7mtkIKhxCAgV1DivMfuYCxPwGVgl1pbw.iCXvoJuyuiqbx6Jle', 'student', '+1 (555) 010-0006'),
(7, 'Sophia Rodriguez', 'sophia.rodriguez@school.com', '$2b$12$h6a7mtkIKhxCAgV1DivMfuYCxPwGVgl1pbw.iCXvoJuyuiqbx6Jle', 'student', '+1 (555) 010-0007'),
(8, 'Ethan Hunt', 'ethan.hunt@school.com', '$2b$12$h6a7mtkIKhxCAgV1DivMfuYCxPwGVgl1pbw.iCXvoJuyuiqbx6Jle', 'student', '+1 (555) 010-0008'),
(9, 'Maya Patel', 'maya.patel@school.com', '$2b$12$h6a7mtkIKhxCAgV1DivMfuYCxPwGVgl1pbw.iCXvoJuyuiqbx6Jle', 'student', '+1 (555) 010-0009')
ON CONFLICT (id) DO NOTHING;

-- Reset sequence for users
SELECT setval('users_id_seq', (SELECT MAX(id) FROM users));

-- Seed Classes
INSERT INTO classes (id, name, section, teacher_id, room, schedule) VALUES
(1, 'Advanced Calculus', 'Section 10-A', 2, 'Room 301', 'Mon, Wed, Fri (09:00 - 10:30)'),
(2, 'Classical Physics', 'Section 11-B', 3, 'Science Lab 2', 'Tue, Thu (10:00 - 11:30)'),
(3, 'World Literature', 'Section 10-A', 4, 'Hall A', 'Mon, Wed (11:00 - 12:30)'),
(4, 'Introduction to Computer Science', 'Section 11-A', 3, 'Lab 1', 'Fri (13:00 - 15:00)')
ON CONFLICT (id) DO NOTHING;

-- Reset sequence for classes
SELECT setval('classes_id_seq', (SELECT MAX(id) FROM classes));

-- Seed Enrollments
INSERT INTO enrollments (class_id, student_id) VALUES
(1, 5), (1, 6), (1, 7), (1, 9),
(2, 5), (2, 7), (2, 8),
(3, 6), (3, 7), (3, 8), (3, 9),
(4, 5), (4, 6), (4, 8), (4, 9)
ON CONFLICT (class_id, student_id) DO NOTHING;

-- Seed Attendance
INSERT INTO attendance (class_id, student_id, date, status, remarks) VALUES
(1, 5, CURRENT_DATE, 'present', 'On time'),
(1, 6, CURRENT_DATE, 'present', 'Active participant'),
(1, 7, CURRENT_DATE, 'late', '10 mins late - bus delay'),
(1, 9, CURRENT_DATE, 'absent', 'Sick leave notified'),
(2, 5, CURRENT_DATE, 'present', 'Lab partner'),
(2, 7, CURRENT_DATE, 'present', 'On time'),
(2, 8, CURRENT_DATE, 'present', 'On time'),
(3, 6, CURRENT_DATE, 'present', 'Completed reading'),
(3, 7, CURRENT_DATE, 'present', 'Submitted essay'),
(3, 8, CURRENT_DATE, 'excused', 'Athletic tournament'),
(3, 9, CURRENT_DATE, 'present', 'On time')
ON CONFLICT (class_id, student_id, date) DO NOTHING;

-- Seed Grades
INSERT INTO grades (class_id, student_id, assignment_name, score, max_score) VALUES
(1, 5, 'Quiz 1: Derivatives', 95.00, 100.00),
(1, 6, 'Quiz 1: Derivatives', 82.50, 100.00),
(1, 7, 'Quiz 1: Derivatives', 88.00, 100.00),
(1, 9, 'Quiz 1: Derivatives', 91.00, 100.00),
(1, 5, 'Midterm Exam', 94.00, 100.00),
(1, 6, 'Midterm Exam', 79.00, 100.00),
(1, 7, 'Midterm Exam', 86.50, 100.00),
(1, 9, 'Midterm Exam', 93.00, 100.00),
(2, 5, 'Lab Report: Mechanics', 98.00, 100.00),
(2, 7, 'Lab Report: Mechanics', 90.00, 100.00),
(2, 8, 'Lab Report: Mechanics', 85.00, 100.00),
(3, 6, 'Essay: Shakespeare Themes', 89.00, 100.00),
(3, 7, 'Essay: Shakespeare Themes', 94.00, 100.00),
(3, 8, 'Essay: Shakespeare Themes', 82.00, 100.00),
(3, 9, 'Essay: Shakespeare Themes', 96.00, 100.00);

-- Seed Announcements
INSERT INTO announcements (title, content, category, author_id) VALUES
('Fall Semester Midterm Examination Schedule', 'Midterm examinations will commence on October 20th. Please check the timetable posted on the main board or with your course instructors.', 'Academic', 1),
('Annual Science & Tech Fair 2026', 'Registrations are now open for all high school projects. Submissions are due by November 5th. Great prizes and mentorship opportunities await!', 'Events', 3),
('Library Extended Hours During Exams', 'The central library will remain open until 9:00 PM on weekdays throughout the upcoming examination fortnight.', 'Notice', 1);
