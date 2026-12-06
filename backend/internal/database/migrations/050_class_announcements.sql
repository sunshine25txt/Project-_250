ALTER TABLE announcements
    DROP CONSTRAINT announcements_audience_check,
    ADD COLUMN class_id INT REFERENCES classes(id) ON DELETE RESTRICT,
    ADD CONSTRAINT announcements_audience_check CHECK (audience IN ('all','admin','teacher','student','class')),
    ADD CONSTRAINT announcements_class_audience_check CHECK ((audience = 'class') = (class_id IS NOT NULL));

CREATE VIEW current_announcement_classes AS
SELECT c.id, c.name, c.section, c.teacher_id
FROM classes c LEFT JOIN academic_periods p ON p.id = c.academic_period_id
WHERE c.archived_at IS NULL AND (p.id IS NULL OR
    (p.status = 'active' AND CURRENT_DATE BETWEEN p.starts_on AND p.ends_on));
