package models

import "time"

type FeePayment struct {
	ID          int        `json:"id"`
	Reference   string     `json:"reference"`
	Amount      float64    `json:"amount"`
	Status      string     `json:"status"`
	SubmittedAt time.Time  `json:"submitted_at"`
	ReviewedAt  *time.Time `json:"reviewed_at,omitempty"`
	ReviewNote  string     `json:"review_note,omitempty"`
}

type FeeDetails struct {
	FeeInvoice
	AcademicPeriodID int          `json:"academic_period_id,omitempty"`
	AcademicYearName string       `json:"academic_year_name,omitempty"`
	PeriodName       string       `json:"period_name,omitempty"`
	FeeScheduleID    int          `json:"fee_schedule_id,omitempty"`
	Payments         []FeePayment `json:"payments"`
}

type IssueFeeRequest struct {
	CreateFeeInvoiceRequest
	AcademicPeriodID int `json:"academic_period_id"`
}

type FeeSchedule struct {
	ID               int     `json:"id"`
	AcademicPeriodID int     `json:"academic_period_id"`
	ClassID          int     `json:"class_id,omitempty"`
	ClassName        string  `json:"class_name,omitempty"`
	AcademicYearName string  `json:"academic_year_name"`
	PeriodName       string  `json:"period_name"`
	Title            string  `json:"title"`
	Description      string  `json:"description"`
	Amount           float64 `json:"amount"`
	EnrollmentDate   string  `json:"enrollment_date"`
	DueDate          string  `json:"due_date"`
	InvoiceCount     int     `json:"invoice_count"`
}

type ReviewFeeRequest struct {
	VerifyFeePaymentRequest
	PaymentID int    `json:"payment_id"`
	Note      string `json:"note"`
}

type FeeInvoiceBatch struct {
	Eligible int `json:"eligible"`
	Created  int `json:"created"`
}
