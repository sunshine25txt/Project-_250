-- Match the former university catalog by both its code and title.
UPDATE curriculum_courses AS c SET archived_at = CURRENT_TIMESTAMP
FROM (VALUES
    ('CSE 133', 'Structured Programming Language'),
    ('CSE 134', 'Structured Programming Language Lab'),
    ('CSE 143', 'Discrete Mathematics'),
    ('EEE 109D', 'Electrical Circuits'),
    ('EEE 110D', 'Electrical Circuits Lab'),
    ('MAT 101D', 'Coordinate Geometry And Linear Algebra'),
    ('ENG 101D', 'Effective Communication in English'),
    ('ENG 102D', 'English Language Lab 1'),
    ('SSS 100D', 'History of the Emergence of Independent Bangladesh'),
    ('CSE 137', 'Data Structure'),
    ('CSE 138', 'Data Structure Lab'),
    ('CSE 147', 'Engineering Ethics and Cyber Law'),
    ('CSE 150', 'Project Work I'),
    ('EEE 111D', 'Electronic Devices and Circuits'),
    ('EEE 112D', 'Electronic Devices and Circuits Lab'),
    ('IPE 106D', 'Engineering Graphics'),
    ('IPE 108D', 'Workshop Practice'),
    ('PHY 103D', 'Mechanics, Wave, Heat & Thermodynamics'),
    ('MAT 103D', 'Calculus'),
    ('CSE 233', 'Object Oriented Programming Language'),
    ('CSE 234', 'Object Oriented Programming Language Lab'),
    ('CSE 237', 'Algorithm Design & Analysis'),
    ('CSE 238', 'Algorithm Design & Analysis Lab'),
    ('BUS 203', 'Cost and Management Accounting'),
    ('PHY 202D', 'Basic Physics Lab'),
    ('STA 202D', 'Basic Statistics & Probability'),
    ('CSE 239', 'Numerical Analysis'),
    ('CSE 240', 'Numerical Analysis Lab'),
    ('CSE 241', 'Introduction to Data Science'),
    ('CSE 242', 'Introduction to Data Science Lab'),
    ('CSE 247', 'Theory of Computation'),
    ('CSE 252', 'Introduction to Competitive Programming'),
    ('EEE 201D', 'Digital Logic Design'),
    ('EEE 202D', 'Digital Logic Design Lab'),
    ('ECO 105D', 'Principles of Economics'),
    ('MAT 204D', 'Complex Variables, Laplace Transform and Fourier Series'),
    ('CSE 250', 'Project Work II'),
    ('CSE 333', 'Database System'),
    ('CSE 334', 'Database System Lab'),
    ('CSE 335', 'Operating System and System Programming'),
    ('CSE 336', 'Operating System and System Programming Lab'),
    ('CSE 341', 'Software Engineering & Design Patterns'),
    ('CSE 342', 'Software Engineering & Design Patterns Lab'),
    ('CSE 344', 'Web Technologies'),
    ('CSE 365', 'Communication Engineering'),
    ('CSE 366', 'Communication Engineering Lab'),
    ('CSE 367', 'Microprocessor and Interfacing'),
    ('CSE 368', 'Microprocessor and Interfacing Lab'),
    ('CSE 325', 'Digital Signal Processing'),
    ('CSE 326', 'Digital Signal Processing Lab'),
    ('CSE 329', 'Computer Architecture'),
    ('CSE 337', 'Artificial Intelligence'),
    ('CSE 338', 'Artificial Intelligence Lab'),
    ('CSE 361', 'Computer Networking'),
    ('CSE 362', 'Computer Networking Lab'),
    ('CSE 376', 'Technical Writing And Presentation'),
    ('CSE 350', 'Project Work III'),
    ('CSE 421', 'Software Project Management'),
    ('CSE 461', 'Introduction to Computer Security'),
    ('CSE 462', 'Introduction to Computer Security Lab'),
    ('CSE 475', 'Machine Learning'),
    ('CSE 476', 'Machine Learning Lab'),
    ('CSE 4', 'Option I'),
    ('CSE 4', 'Option I Lab'),
    ('CSE 4', 'Thesis / Project (CSE 450 Project / CSE 480 Thesis)'),
    ('CSE 493', 'Computer Graphics'),
    ('CSE 494', 'Computer Graphics Lab'),
    ('CSE 4', 'Option II'),
    ('CSE 4', 'Option II Lab'),
    ('CSE 4', 'Thesis / Project (CSE 452 Project / CSE 482 Thesis)'),
    ('CSE 484', 'Viva Voce')
) AS legacy(code, title)
WHERE c.course_code=legacy.code AND c.title=legacy.title AND c.archived_at IS NULL;

-- Keep superseded rows and their IDs for historical references.
WITH duplicates AS (
    SELECT id, row_number() OVER (
        PARTITION BY semester_id, lower(btrim(course_code)) ORDER BY id DESC
    ) AS preference
    FROM curriculum_courses WHERE archived_at IS NULL
)
UPDATE curriculum_courses c SET archived_at = CURRENT_TIMESTAMP
FROM duplicates d WHERE d.id=c.id AND d.preference > 1;

CREATE UNIQUE INDEX curriculum_course_level_code ON curriculum_courses (semester_id, lower(btrim(course_code)))
    WHERE archived_at IS NULL;

UPDATE classes SET archived_at=CURRENT_TIMESTAMP WHERE academic_period_id IS NULL AND
    (name, section, room, schedule) IN (
        ('Advanced Calculus', 'Section 10-A', 'Room 301', 'Mon, Wed, Fri (09:00 - 10:30)'),
        ('Classical Physics', 'Section 11-B', 'Science Lab 2', 'Tue, Thu (10:00 - 11:30)'),
        ('World Literature', 'Section 10-A', 'Hall A', 'Mon, Wed (11:00 - 12:30)'),
        ('Introduction to Computer Science', 'Section 11-A', 'Lab 1', 'Fri (13:00 - 15:00)')
    );