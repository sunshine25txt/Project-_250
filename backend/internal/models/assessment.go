package models

import "time"

type Exam struct {
	ID               int        `json:"id"`
	ClassID          int        `json:"class_id"`
	ClassName        string     `json:"class_name"`
	AcademicPeriodID int        `json:"academic_period_id"`
	PeriodName       string     `json:"period_name"`
	AcademicYearID   int        `json:"academic_year_id"`
	AcademicYearName string     `json:"academic_year_name"`
	Name             string     `json:"name"`
	Date             string     `json:"exam_date"`
	Status           string     `json:"status"`
	SubmittedAt      *time.Time `json:"submitted_at,omitempty"`
	ApprovedAt       *time.Time `json:"approved_at,omitempty"`
	PublishedAt      *time.Time `json:"published_at,omitempty"`
}

type ExamSubject struct {
	SubjectID int     `json:"subject_id"`
	Name      string  `json:"name"`
	MaxScore  float64 `json:"max_score"`
}

type ExamCandidate struct {
	StudentID int    `json:"student_id"`
	Name      string `json:"name"`
	Enrolled  bool   `json:"enrolled"`
}

type ExamMark struct {
	SubjectID int      `json:"subject_id"`
	StudentID int      `json:"student_id"`
	Score     *float64 `json:"score"`
}

type ExamDetails struct {
	Exam
	Subjects   []ExamSubject   `json:"subjects"`
	Candidates []ExamCandidate `json:"candidates"`
	Marks      []ExamMark      `json:"marks"`
}

type CreateExamRequest struct {
	ClassID  int           `json:"class_id"`
	Name     string        `json:"name"`
	Date     string        `json:"exam_date"`
	Subjects []ExamSubject `json:"subjects"`
}

type ExamFilter struct {
	ClassID          int
	StudentID        int
	AcademicYearID   int
	AcademicPeriodID int
	ExamID           int
	LegacyOnly       bool
}

type ExamResult struct {
	Grade
	ExamID           int    `json:"exam_id,omitempty"`
	ExamName         string `json:"exam_name,omitempty"`
	SubjectID        int    `json:"subject_id,omitempty"`
	SubjectName      string `json:"subject_name,omitempty"`
	AcademicPeriodID int    `json:"academic_period_id,omitempty"`
	PeriodName       string `json:"period_name,omitempty"`
	AcademicYearID   int    `json:"academic_year_id,omitempty"`
	AcademicYearName string `json:"academic_year_name,omitempty"`
}
