package models

type AcademicYear struct {
	ID       int    `json:"id"`
	Name     string `json:"name"`
	StartsOn string `json:"starts_on"`
	EndsOn   string `json:"ends_on"`
}

type AcademicPeriod struct {
	ID             int    `json:"id"`
	AcademicYearID int    `json:"academic_year_id"`
	TermNo         int    `json:"term_no"`
	Name           string `json:"name"`
	StartsOn       string `json:"starts_on"`
	EndsOn         string `json:"ends_on"`
	Status         string `json:"status"`
}

type EnrollmentDetails struct {
	AcademicGroup   *string `json:"academic_group"`
	RollNumber      *string `json:"roll_number"`
	OptionalSubject *string `json:"optional_subject"`
}

type MoveStudentsRequest struct {
	ClassID     int    `json:"class_id"`
	StudentIDs  []int  `json:"student_ids"`
	EffectiveOn string `json:"effective_on"`
}

type EnrollmentHistory struct {
	ID      int    `json:"id"`
	ClassID int    `json:"class_id"`
	Name    string `json:"class_name"`
	Period  string `json:"period"`
	Starts  string `json:"starts_on"`
	Ends    string `json:"ends_on,omitempty"`
}

type StudentProfile struct {
	DateOfBirth   string `json:"date_of_birth,omitempty"`
	Gender        string `json:"gender,omitempty"`
	FatherName    string `json:"father_name,omitempty"`
	MotherName    string `json:"mother_name,omitempty"`
	GuardianPhone string `json:"guardian_phone,omitempty"`
	Address       string `json:"address,omitempty"`
}

type UpdateUserRequest struct {
	Name          *string `json:"name"`
	Email         *string `json:"email"`
	Phone         *string `json:"phone"`
	DateOfBirth   *string `json:"date_of_birth"`
	Gender        *string `json:"gender"`
	FatherName    *string `json:"father_name"`
	MotherName    *string `json:"mother_name"`
	GuardianPhone *string `json:"guardian_phone"`
	Address       *string `json:"address"`
	ClassID       *int    `json:"class_id"`
	EnrollmentDetails
}

type AuditEvent struct {
	ID         int64  `json:"id"`
	ActorID    int    `json:"actor_id"`
	ActorName  string `json:"actor_name"`
	Action     string `json:"action"`
	EntityType string `json:"entity_type"`
	EntityID   int    `json:"entity_id"`
	CreatedAt  string `json:"created_at"`
}
