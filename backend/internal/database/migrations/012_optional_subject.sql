ALTER TABLE enrollments ADD COLUMN optional_subject_id INT REFERENCES curriculum_courses(id) ON DELETE RESTRICT;
CREATE INDEX enrollments_optional_subject ON enrollments(optional_subject_id) WHERE optional_subject_id IS NOT NULL;

UPDATE enrollments e SET optional_subject_id = (
    SELECT s.id FROM classes c JOIN curriculum_courses s ON s.semester_id=c.curriculum_level_id
    WHERE c.id=e.class_id AND s.archived_at IS NULL AND s.is_option
      AND s.academic_group IN ('General',e.academic_group)
      AND e.optional_subject IN (s.course_code,s.title)
    ORDER BY (s.course_code=e.optional_subject) DESC,s.id
    LIMIT 1
) WHERE e.optional_subject<>'';
