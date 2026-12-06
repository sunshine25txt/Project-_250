--
-- PostgreSQL database dump
--

\restrict ZVaTehC8ZLbaqYkpCwR5J9ZwTLhLqsBN5j3fB0RZ2poVIJ5NjftolkFXSaqHkbc

-- Dumped from database version 16.16
-- Dumped by pg_dump version 16.16

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: academic_periods; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.academic_periods (
    id integer NOT NULL,
    academic_year_id integer NOT NULL,
    term_no integer NOT NULL,
    name character varying(80) NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL,
    status character varying(12) DEFAULT 'planned'::character varying NOT NULL,
    CONSTRAINT academic_periods_check CHECK ((ends_on >= starts_on)),
    CONSTRAINT academic_periods_status_check CHECK (((status)::text = ANY ((ARRAY['planned'::character varying, 'active'::character varying, 'closed'::character varying])::text[]))),
    CONSTRAINT academic_periods_term_no_check CHECK (((term_no >= 1) AND (term_no <= 4)))
);


ALTER TABLE public.academic_periods OWNER TO postgres;

--
-- Name: academic_periods_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.academic_periods_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.academic_periods_id_seq OWNER TO postgres;

--
-- Name: academic_periods_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.academic_periods_id_seq OWNED BY public.academic_periods.id;


--
-- Name: academic_years; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.academic_years (
    id integer NOT NULL,
    name character varying(80) NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL,
    CONSTRAINT academic_years_check CHECK ((ends_on >= starts_on))
);


ALTER TABLE public.academic_years OWNER TO postgres;

--
-- Name: academic_years_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.academic_years_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.academic_years_id_seq OWNER TO postgres;

--
-- Name: academic_years_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.academic_years_id_seq OWNED BY public.academic_years.id;


--
-- Name: admissions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.admissions (
    id integer NOT NULL,
    name character varying(100) NOT NULL,
    email character varying(150) NOT NULL,
    phone character varying(30) DEFAULT ''::character varying NOT NULL,
    date_of_birth date,
    gender character varying(30) DEFAULT ''::character varying NOT NULL,
    father_name character varying(100) DEFAULT ''::character varying NOT NULL,
    mother_name character varying(100) DEFAULT ''::character varying NOT NULL,
    guardian_phone character varying(30) DEFAULT ''::character varying NOT NULL,
    address text DEFAULT ''::text NOT NULL,
    notes text DEFAULT ''::text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    student_id integer,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT admissions_check CHECK (((status = 'admitted'::text) = (student_id IS NOT NULL))),
    CONSTRAINT admissions_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'admitted'::text])))
);


ALTER TABLE public.admissions OWNER TO postgres;

--
-- Name: admissions_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.admissions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.admissions_id_seq OWNER TO postgres;

--
-- Name: admissions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.admissions_id_seq OWNED BY public.admissions.id;


--
-- Name: announcement_reads; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.announcement_reads (
    announcement_id integer NOT NULL,
    user_id integer NOT NULL,
    read_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.announcement_reads OWNER TO postgres;

--
-- Name: announcements; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.announcements (
    id integer NOT NULL,
    title character varying(200) NOT NULL,
    content text NOT NULL,
    category character varying(50) DEFAULT 'General'::character varying NOT NULL,
    author_id integer,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    audience text DEFAULT 'all'::text NOT NULL,
    archived_at timestamp with time zone,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    class_id integer,
    CONSTRAINT announcements_audience_check CHECK ((audience = ANY (ARRAY['all'::text, 'admin'::text, 'teacher'::text, 'student'::text, 'class'::text]))),
    CONSTRAINT announcements_class_audience_check CHECK (((audience = 'class'::text) = (class_id IS NOT NULL)))
);


ALTER TABLE public.announcements OWNER TO postgres;

--
-- Name: announcements_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.announcements_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.announcements_id_seq OWNER TO postgres;

--
-- Name: announcements_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.announcements_id_seq OWNED BY public.announcements.id;


--
-- Name: attendance; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.attendance (
    id integer NOT NULL,
    class_id integer NOT NULL,
    student_id integer NOT NULL,
    date date NOT NULL,
    status character varying(20) NOT NULL,
    remarks text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    enrollment_id integer,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT attendance_status_check CHECK (((status)::text = ANY ((ARRAY['present'::character varying, 'absent'::character varying, 'late'::character varying, 'excused'::character varying])::text[])))
);


ALTER TABLE public.attendance OWNER TO postgres;

--
-- Name: attendance_corrections; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.attendance_corrections (
    id integer NOT NULL,
    attendance_id integer NOT NULL,
    requested_by integer NOT NULL,
    original_updated_at timestamp with time zone NOT NULL,
    original_status character varying(20) NOT NULL,
    new_status character varying(20) NOT NULL,
    reason text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    reviewed_by integer,
    reviewed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT attendance_corrections_check CHECK (((original_status)::text <> (new_status)::text)),
    CONSTRAINT attendance_corrections_new_status_check CHECK (((new_status)::text = ANY ((ARRAY['present'::character varying, 'absent'::character varying, 'late'::character varying, 'excused'::character varying])::text[]))),
    CONSTRAINT attendance_corrections_reason_check CHECK (((length(btrim(reason)) >= 1) AND (length(btrim(reason)) <= 1000))),
    CONSTRAINT attendance_corrections_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])))
);


ALTER TABLE public.attendance_corrections OWNER TO postgres;

--
-- Name: attendance_corrections_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.attendance_corrections_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.attendance_corrections_id_seq OWNER TO postgres;

--
-- Name: attendance_corrections_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.attendance_corrections_id_seq OWNED BY public.attendance_corrections.id;


--
-- Name: attendance_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.attendance_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.attendance_id_seq OWNER TO postgres;

--
-- Name: attendance_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.attendance_id_seq OWNED BY public.attendance.id;


--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.audit_logs (
    id bigint NOT NULL,
    actor_id integer NOT NULL,
    action character varying(80) NOT NULL,
    entity_type character varying(40) NOT NULL,
    entity_id integer NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.audit_logs OWNER TO postgres;

--
-- Name: audit_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.audit_logs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.audit_logs_id_seq OWNER TO postgres;

--
-- Name: audit_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.audit_logs_id_seq OWNED BY public.audit_logs.id;


--
-- Name: auth_login_attempts; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.auth_login_attempts (
    user_id integer NOT NULL,
    window_started_at timestamp with time zone NOT NULL,
    attempts integer NOT NULL,
    CONSTRAINT auth_login_attempts_attempts_check CHECK ((attempts > 0))
);


ALTER TABLE public.auth_login_attempts OWNER TO postgres;

--
-- Name: auth_refresh_tokens; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.auth_refresh_tokens (
    token_hash text NOT NULL,
    session_id text NOT NULL,
    consumed_at timestamp with time zone
);


ALTER TABLE public.auth_refresh_tokens OWNER TO postgres;

--
-- Name: auth_sessions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.auth_sessions (
    id text NOT NULL,
    user_id integer NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    revoked_at timestamp with time zone
);


ALTER TABLE public.auth_sessions OWNER TO postgres;

--
-- Name: class_subjects; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.class_subjects (
    class_id integer NOT NULL,
    subject_id integer NOT NULL
);


ALTER TABLE public.class_subjects OWNER TO postgres;

--
-- Name: classes; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.classes (
    id integer NOT NULL,
    name character varying(100) NOT NULL,
    section character varying(50) NOT NULL,
    teacher_id integer,
    room character varying(50),
    schedule character varying(100),
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    archived_at timestamp with time zone,
    academic_period_id integer,
    curriculum_level_id integer
);


ALTER TABLE public.classes OWNER TO postgres;

--
-- Name: classes_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.classes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.classes_id_seq OWNER TO postgres;

--
-- Name: classes_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.classes_id_seq OWNED BY public.classes.id;


--
-- Name: current_announcement_classes; Type: VIEW; Schema: public; Owner: postgres
--

CREATE VIEW public.current_announcement_classes AS
 SELECT c.id,
    c.name,
    c.section,
    c.teacher_id
   FROM (public.classes c
     LEFT JOIN public.academic_periods p ON ((p.id = c.academic_period_id)))
  WHERE ((c.archived_at IS NULL) AND ((p.id IS NULL) OR (((p.status)::text = 'active'::text) AND ((CURRENT_DATE >= p.starts_on) AND (CURRENT_DATE <= p.ends_on)))));


ALTER VIEW public.current_announcement_classes OWNER TO postgres;

--
-- Name: curriculum_courses; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.curriculum_courses (
    id integer NOT NULL,
    semester_id integer NOT NULL,
    course_code character varying(24) NOT NULL,
    title character varying(180) NOT NULL,
    theory_hours integer DEFAULT 0 NOT NULL,
    lab_hours integer DEFAULT 0 NOT NULL,
    credits numeric(4,1) DEFAULT 0 NOT NULL,
    prerequisite text DEFAULT ''::text NOT NULL,
    is_option boolean DEFAULT false NOT NULL,
    academic_group character varying(40) DEFAULT 'General'::character varying NOT NULL,
    archived_at timestamp with time zone,
    CONSTRAINT curriculum_courses_credits_check CHECK ((credits >= (0)::numeric)),
    CONSTRAINT curriculum_courses_lab_hours_check CHECK ((lab_hours >= 0)),
    CONSTRAINT curriculum_courses_theory_hours_check CHECK ((theory_hours >= 0))
);


ALTER TABLE public.curriculum_courses OWNER TO postgres;

--
-- Name: curriculum_courses_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.curriculum_courses_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.curriculum_courses_id_seq OWNER TO postgres;

--
-- Name: curriculum_courses_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.curriculum_courses_id_seq OWNED BY public.curriculum_courses.id;


--
-- Name: enrollments; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.enrollments (
    id integer NOT NULL,
    class_id integer NOT NULL,
    student_id integer NOT NULL,
    enrolled_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    starts_on date DEFAULT CURRENT_DATE NOT NULL,
    ends_on date,
    academic_group character varying(40) DEFAULT 'General'::character varying NOT NULL,
    roll_number character varying(30) DEFAULT ''::character varying NOT NULL,
    optional_subject character varying(120) DEFAULT ''::character varying NOT NULL,
    optional_subject_id integer,
    CONSTRAINT valid_enrollment_dates CHECK (((ends_on IS NULL) OR (ends_on >= starts_on)))
);


ALTER TABLE public.enrollments OWNER TO postgres;

--
-- Name: enrollments_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.enrollments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.enrollments_id_seq OWNER TO postgres;

--
-- Name: enrollments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.enrollments_id_seq OWNED BY public.enrollments.id;


--
-- Name: exam_candidates; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.exam_candidates (
    exam_id integer NOT NULL,
    class_id integer NOT NULL,
    student_id integer NOT NULL,
    enrollment_id integer NOT NULL,
    student_name character varying(100) NOT NULL
);


ALTER TABLE public.exam_candidates OWNER TO postgres;

--
-- Name: exam_marks; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.exam_marks (
    id integer NOT NULL,
    exam_id integer NOT NULL,
    subject_id integer NOT NULL,
    student_id integer NOT NULL,
    score numeric(6,2) NOT NULL,
    max_score numeric(6,2) NOT NULL,
    recorded_by integer NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT exam_marks_check CHECK (((score >= (0)::numeric) AND (score <= max_score)))
);


ALTER TABLE public.exam_marks OWNER TO postgres;

--
-- Name: exam_marks_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.exam_marks ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.exam_marks_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: exam_subjects; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.exam_subjects (
    exam_id integer NOT NULL,
    subject_id integer NOT NULL,
    subject_name character varying(180) NOT NULL,
    max_score numeric(6,2) NOT NULL,
    CONSTRAINT exam_subjects_max_score_check CHECK (((max_score > (0)::numeric) AND (max_score <= (9999)::numeric)))
);


ALTER TABLE public.exam_subjects OWNER TO postgres;

--
-- Name: exams; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.exams (
    id integer NOT NULL,
    class_id integer NOT NULL,
    class_name character varying(155) NOT NULL,
    academic_period_id integer NOT NULL,
    name character varying(120) NOT NULL,
    exam_date date NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    created_by integer NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    submitted_at timestamp with time zone,
    approved_at timestamp with time zone,
    published_at timestamp with time zone,
    CONSTRAINT exams_check CHECK (((status <> 'draft'::text) = (submitted_at IS NOT NULL))),
    CONSTRAINT exams_check1 CHECK (((status = ANY (ARRAY['approved'::text, 'published'::text])) = (approved_at IS NOT NULL))),
    CONSTRAINT exams_check2 CHECK (((status = 'published'::text) = (published_at IS NOT NULL))),
    CONSTRAINT exams_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'submitted'::text, 'approved'::text, 'published'::text])))
);


ALTER TABLE public.exams OWNER TO postgres;

--
-- Name: exams_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.exams ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.exams_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: fee_invoices; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.fee_invoices (
    id integer NOT NULL,
    student_id integer NOT NULL,
    title character varying(120) NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    amount numeric(12,2) NOT NULL,
    due_date date,
    status character varying(24) DEFAULT 'due'::character varying NOT NULL,
    payment_reference character varying(120) DEFAULT ''::character varying NOT NULL,
    payment_submitted_at timestamp with time zone,
    verified_by integer,
    verified_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    semester_id integer,
    academic_period_id integer,
    fee_schedule_id integer,
    identity_enforced boolean DEFAULT true NOT NULL,
    CONSTRAINT fee_invoices_academic_scope_check CHECK ((((academic_period_id IS NULL) OR (semester_id IS NULL)) AND ((fee_schedule_id IS NULL) OR (academic_period_id IS NOT NULL)))),
    CONSTRAINT fee_invoices_amount_check CHECK ((amount > (0)::numeric)),
    CONSTRAINT fee_invoices_status_check CHECK (((status)::text = ANY ((ARRAY['due'::character varying, 'verification_pending'::character varying, 'paid'::character varying])::text[])))
);


ALTER TABLE public.fee_invoices OWNER TO postgres;

--
-- Name: fee_invoices_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.fee_invoices_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.fee_invoices_id_seq OWNER TO postgres;

--
-- Name: fee_invoices_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.fee_invoices_id_seq OWNED BY public.fee_invoices.id;


--
-- Name: fee_payment_submissions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.fee_payment_submissions (
    id integer NOT NULL,
    invoice_id integer NOT NULL,
    reference character varying(120) NOT NULL,
    amount numeric(12,2) NOT NULL,
    status text NOT NULL,
    submitted_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    reviewed_at timestamp with time zone,
    reviewed_by integer,
    review_note text DEFAULT ''::text NOT NULL,
    legacy boolean DEFAULT false NOT NULL,
    CONSTRAINT fee_payment_submissions_amount_check CHECK ((amount > (0)::numeric)),
    CONSTRAINT fee_payment_submissions_check CHECK ((legacy OR ((length(btrim((reference)::text)) >= 4) AND (length(btrim((reference)::text)) <= 120)))),
    CONSTRAINT fee_payment_submissions_check1 CHECK ((legacy OR ((status = 'pending'::text) = (reviewed_at IS NULL)))),
    CONSTRAINT fee_payment_submissions_check2 CHECK ((legacy OR ((status = 'pending'::text) = (reviewed_by IS NULL)))),
    CONSTRAINT fee_payment_submissions_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'verified'::text, 'rejected'::text])))
);


ALTER TABLE public.fee_payment_submissions OWNER TO postgres;

--
-- Name: fee_payment_submissions_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.fee_payment_submissions ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.fee_payment_submissions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: fee_schedules; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.fee_schedules (
    id integer NOT NULL,
    academic_period_id integer NOT NULL,
    class_id integer,
    title character varying(120) NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    amount numeric(12,2) NOT NULL,
    enrollment_date date NOT NULL,
    due_date date NOT NULL,
    created_by integer NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT fee_schedules_amount_check CHECK (((amount > (0)::numeric) AND (amount <= 9999999999.99))),
    CONSTRAINT fee_schedules_check CHECK ((due_date >= enrollment_date))
);


ALTER TABLE public.fee_schedules OWNER TO postgres;

--
-- Name: fee_schedules_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.fee_schedules ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.fee_schedules_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: grades; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.grades (
    id integer NOT NULL,
    class_id integer NOT NULL,
    student_id integer NOT NULL,
    assignment_name character varying(100) NOT NULL,
    score numeric(5,2) NOT NULL,
    max_score numeric(5,2) DEFAULT 100.00 NOT NULL,
    graded_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.grades OWNER TO postgres;

--
-- Name: grades_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.grades_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.grades_id_seq OWNER TO postgres;

--
-- Name: grades_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.grades_id_seq OWNED BY public.grades.id;


--
-- Name: leave_requests; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.leave_requests (
    id integer NOT NULL,
    user_id integer NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL,
    reason text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    reviewed_by integer,
    reviewed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT leave_requests_check CHECK ((ends_on >= starts_on)),
    CONSTRAINT leave_requests_reason_check CHECK (((length(btrim(reason)) >= 1) AND (length(btrim(reason)) <= 1000))),
    CONSTRAINT leave_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])))
);


ALTER TABLE public.leave_requests OWNER TO postgres;

--
-- Name: leave_requests_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.leave_requests_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.leave_requests_id_seq OWNER TO postgres;

--
-- Name: leave_requests_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.leave_requests_id_seq OWNED BY public.leave_requests.id;


--
-- Name: password_reset_otps; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.password_reset_otps (
    id integer NOT NULL,
    user_id integer NOT NULL,
    otp_hash character varying(64) NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    attempts integer DEFAULT 0 NOT NULL
);


ALTER TABLE public.password_reset_otps OWNER TO postgres;

--
-- Name: password_reset_otps_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.password_reset_otps_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.password_reset_otps_id_seq OWNER TO postgres;

--
-- Name: password_reset_otps_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.password_reset_otps_id_seq OWNED BY public.password_reset_otps.id;


--
-- Name: schema_migrations; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.schema_migrations (
    version text NOT NULL,
    checksum text NOT NULL,
    applied_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.schema_migrations OWNER TO postgres;

--
-- Name: semesters; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.semesters (
    id integer NOT NULL,
    year_no integer NOT NULL,
    term_no integer NOT NULL,
    name character varying(80) NOT NULL,
    is_active boolean DEFAULT false NOT NULL,
    CONSTRAINT semesters_term_no_check CHECK ((term_no = ANY (ARRAY[1, 2]))),
    CONSTRAINT semesters_year_no_check CHECK (((year_no >= 1) AND (year_no <= 10)))
);


ALTER TABLE public.semesters OWNER TO postgres;

--
-- Name: semesters_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.semesters_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.semesters_id_seq OWNER TO postgres;

--
-- Name: semesters_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.semesters_id_seq OWNED BY public.semesters.id;


--
-- Name: student_semesters; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.student_semesters (
    student_id integer NOT NULL,
    semester_id integer NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    academic_group character varying(40) DEFAULT 'General'::character varying NOT NULL,
    roll_number character varying(30) DEFAULT ''::character varying NOT NULL,
    section character varying(20) DEFAULT 'A'::character varying NOT NULL,
    optional_subject character varying(120) DEFAULT ''::character varying NOT NULL
);


ALTER TABLE public.student_semesters OWNER TO postgres;

--
-- Name: teacher_attendance; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.teacher_attendance (
    teacher_id integer NOT NULL,
    date date NOT NULL,
    status text NOT NULL,
    marked_by integer NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT teacher_attendance_status_check CHECK ((status = ANY (ARRAY['present'::text, 'absent'::text, 'late'::text, 'excused'::text])))
);


ALTER TABLE public.teacher_attendance OWNER TO postgres;

--
-- Name: timetable_entries; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.timetable_entries (
    id integer NOT NULL,
    class_id integer NOT NULL,
    subject_id integer NOT NULL,
    teacher_id integer NOT NULL,
    room text NOT NULL,
    weekday smallint NOT NULL,
    start_minute smallint NOT NULL,
    end_minute smallint NOT NULL,
    archived_at timestamp with time zone,
    CONSTRAINT timetable_entries_check CHECK ((((end_minute >= 1) AND (end_minute <= 1440)) AND (end_minute > start_minute))),
    CONSTRAINT timetable_entries_room_check CHECK (((length(btrim(room)) >= 1) AND (length(btrim(room)) <= 50))),
    CONSTRAINT timetable_entries_start_minute_check CHECK (((start_minute >= 0) AND (start_minute <= 1439))),
    CONSTRAINT timetable_entries_weekday_check CHECK (((weekday >= 0) AND (weekday <= 6)))
);


ALTER TABLE public.timetable_entries OWNER TO postgres;

--
-- Name: timetable_entries_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.timetable_entries_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.timetable_entries_id_seq OWNER TO postgres;

--
-- Name: timetable_entries_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.timetable_entries_id_seq OWNED BY public.timetable_entries.id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.users (
    id integer NOT NULL,
    name character varying(100) NOT NULL,
    email character varying(150) NOT NULL,
    password_hash character varying(255) NOT NULL,
    role character varying(20) NOT NULL,
    phone character varying(30),
    avatar_url text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    archived_at timestamp with time zone,
    date_of_birth date,
    gender character varying(32) DEFAULT ''::character varying NOT NULL,
    father_name character varying(100) DEFAULT ''::character varying NOT NULL,
    mother_name character varying(100) DEFAULT ''::character varying NOT NULL,
    guardian_phone character varying(30) DEFAULT ''::character varying NOT NULL,
    address text DEFAULT ''::text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    teacher_requested_at timestamp with time zone,
    google_subject text,
    student_requested_at timestamp with time zone,
    CONSTRAINT users_pending_registration_is_inactive CHECK ((((teacher_requested_at IS NULL) AND (student_requested_at IS NULL)) OR ((NOT is_active) AND ((role)::text = 'student'::text)))),
    CONSTRAINT users_role_check CHECK (((role)::text = ANY ((ARRAY['admin'::character varying, 'teacher'::character varying, 'student'::character varying])::text[]))),
    CONSTRAINT users_single_registration_request CHECK (((teacher_requested_at IS NULL) OR (student_requested_at IS NULL)))
);


ALTER TABLE public.users OWNER TO postgres;

--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.users_id_seq OWNER TO postgres;

--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: academic_periods id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.academic_periods ALTER COLUMN id SET DEFAULT nextval('public.academic_periods_id_seq'::regclass);


--
-- Name: academic_years id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.academic_years ALTER COLUMN id SET DEFAULT nextval('public.academic_years_id_seq'::regclass);


--
-- Name: admissions id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.admissions ALTER COLUMN id SET DEFAULT nextval('public.admissions_id_seq'::regclass);


--
-- Name: announcements id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.announcements ALTER COLUMN id SET DEFAULT nextval('public.announcements_id_seq'::regclass);


--
-- Name: attendance id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.attendance ALTER COLUMN id SET DEFAULT nextval('public.attendance_id_seq'::regclass);


--
-- Name: attendance_corrections id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.attendance_corrections ALTER COLUMN id SET DEFAULT nextval('public.attendance_corrections_id_seq'::regclass);


--
-- Name: audit_logs id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.audit_logs ALTER COLUMN id SET DEFAULT nextval('public.audit_logs_id_seq'::regclass);


--
-- Name: classes id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.classes ALTER COLUMN id SET DEFAULT nextval('public.classes_id_seq'::regclass);


--
-- Name: curriculum_courses id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.curriculum_courses ALTER COLUMN id SET DEFAULT nextval('public.curriculum_courses_id_seq'::regclass);


--
-- Name: enrollments id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.enrollments ALTER COLUMN id SET DEFAULT nextval('public.enrollments_id_seq'::regclass);


--
-- Name: fee_invoices id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.fee_invoices ALTER COLUMN id SET DEFAULT nextval('public.fee_invoices_id_seq'::regclass);


--
-- Name: grades id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.grades ALTER COLUMN id SET DEFAULT nextval('public.grades_id_seq'::regclass);


--
-- Name: leave_requests id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.leave_requests ALTER COLUMN id SET DEFAULT nextval('public.leave_requests_id_seq'::regclass);


--
-- Name: password_reset_otps id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.password_reset_otps ALTER COLUMN id SET DEFAULT nextval('public.password_reset_otps_id_seq'::regclass);


--
-- Name: semesters id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.semesters ALTER COLUMN id SET DEFAULT nextval('public.semesters_id_seq'::regclass);


--
-- Name: timetable_entries id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.timetable_entries ALTER COLUMN id SET DEFAULT nextval('public.timetable_entries_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Data for Name: academic_periods; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.academic_periods (id, academic_year_id, term_no, name, starts_on, ends_on, status) FROM stdin;
1	1	1	Demo Semester	2026-11-23	2027-03-06	active
\.


--
-- Data for Name: academic_years; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.academic_years (id, name, starts_on, ends_on) FROM stdin;
1	Demo Academic Year 2026-11-23	2026-11-23	2027-06-04
\.


--
-- Data for Name: admissions; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.admissions (id, name, email, phone, date_of_birth, gender, father_name, mother_name, guardian_phone, address, notes, status, student_id, created_at, updated_at) FROM stdin;
1	Demo Applicant Rafi	rafi.admission@school-demo.example.test		\N						Demo application for the admissions workflow.	pending	\N	2026-12-05 03:00:00+00	2026-12-05 03:00:00+00
2	Demo Applicant Nabila	nabila.admission@school-demo.example.test		\N						Demo application for the admissions workflow.	approved	\N	2026-12-02 03:00:00+00	2026-12-02 08:00:00+00
3	Demo Applicant Omar	omar.admission@school-demo.example.test		\N						Demo application for the admissions workflow.	rejected	\N	2026-11-29 03:00:00+00	2026-11-29 08:00:00+00
4	Nila Rahman (Demo)	student.5a.1@school-demo.example.test		\N						Demo application for the admissions workflow.	admitted	12	2026-11-25 03:00:00+00	2026-11-25 08:00:00+00
\.


--
-- Data for Name: announcement_reads; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.announcement_reads (announcement_id, user_id, read_at) FROM stdin;
4	10	2026-11-24 05:00:00+00
4	14	2026-11-24 05:00:00+00
4	18	2026-11-24 05:00:00+00
4	16	2026-11-24 05:00:00+00
5	12	2026-12-05 21:13:01.817503+00
4	12	2026-12-05 21:13:01.818633+00
\.


--
-- Data for Name: announcements; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.announcements (id, title, content, category, author_id, created_at, audience, archived_at, updated_at, class_id) FROM stdin;
1	Fall Semester Midterm Examination Schedule	Midterm examinations will commence on October 20th. Please check the timetable posted on the main board or with your course instructors.	Academic	1	2026-12-05 16:31:40.573442+00	all	2026-12-05 20:39:58.526746+00	2026-12-05 16:31:40.573442+00	\N
2	Annual Science & Tech Fair 2026	Registrations are now open for all high school projects. Submissions are due by November 5th. Great prizes and mentorship opportunities await!	Events	3	2026-12-05 16:31:40.573442+00	all	2026-12-05 20:39:58.526746+00	2026-12-05 16:31:40.573442+00	\N
3	Library Extended Hours During Exams	The central library will remain open until 9:00 PM on weekdays throughout the upcoming examination fortnight.	Notice	1	2026-12-05 16:31:40.573442+00	all	2026-12-05 20:39:58.526746+00	2026-12-05 16:31:40.573442+00	\N
4	Demo: Welcome to the school activity preview	Review your class timetable and attendance. Students can check published assessment results and fee details.	General	1	2026-11-24 04:00:00+00	all	\N	2026-11-24 04:00:00+00	\N
5	Demo: Feedback for the latest assessment	Open Grades to review your published results and prepare one question for the next class.	Academic	1	2026-12-02 04:00:00+00	student	\N	2026-12-02 04:00:00+00	\N
6	Demo: Attendance and assessment reminders	Check your class register and review the assessment waiting for submission.	Academic	1	2026-12-04 04:00:00+00	teacher	\N	2026-12-04 04:00:00+00	\N
7	Demo: Weekly school review	Review the pending attendance correction, leave request, and submitted fee references.	General	1	2026-12-05 04:00:00+00	admin	\N	2026-12-05 04:00:00+00	\N
\.


--
-- Data for Name: attendance; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.attendance (id, class_id, student_id, date, status, remarks, created_at, enrollment_id, updated_at) FROM stdin;
1	1	5	2026-12-05	present	On time	2026-12-05 16:31:40.566333+00	1	2026-12-05 20:39:58.526746+00
2	1	6	2026-12-05	present	Active participant	2026-12-05 16:31:40.566333+00	2	2026-12-05 20:39:58.526746+00
3	1	7	2026-12-05	late	10 mins late - bus delay	2026-12-05 16:31:40.566333+00	3	2026-12-05 20:39:58.526746+00
4	1	9	2026-12-05	absent	Sick leave notified	2026-12-05 16:31:40.566333+00	4	2026-12-05 20:39:58.526746+00
5	2	5	2026-12-05	present	Lab partner	2026-12-05 16:31:40.566333+00	5	2026-12-05 20:39:58.526746+00
6	2	7	2026-12-05	present	On time	2026-12-05 16:31:40.566333+00	6	2026-12-05 20:39:58.526746+00
7	2	8	2026-12-05	present	On time	2026-12-05 16:31:40.566333+00	7	2026-12-05 20:39:58.526746+00
8	3	6	2026-12-05	present	Completed reading	2026-12-05 16:31:40.566333+00	8	2026-12-05 20:39:58.526746+00
9	3	7	2026-12-05	present	Submitted essay	2026-12-05 16:31:40.566333+00	9	2026-12-05 20:39:58.526746+00
10	3	8	2026-12-05	excused	Athletic tournament	2026-12-05 16:31:40.566333+00	10	2026-12-05 20:39:58.526746+00
11	3	9	2026-12-05	present	On time	2026-12-05 16:31:40.566333+00	11	2026-12-05 20:39:58.526746+00
12	5	12	2026-11-23	present		2026-11-23 03:10:00+00	16	2026-11-23 03:10:00+00
13	5	13	2026-11-23	present		2026-11-23 03:10:00+00	17	2026-11-23 03:10:00+00
14	5	14	2026-11-23	present		2026-11-23 03:10:00+00	18	2026-11-23 03:10:00+00
15	5	15	2026-11-23	present		2026-11-23 03:10:00+00	19	2026-11-23 03:10:00+00
16	6	16	2026-11-23	present		2026-11-23 03:10:00+00	20	2026-11-23 03:10:00+00
17	6	17	2026-11-23	present		2026-11-23 03:10:00+00	21	2026-11-23 03:10:00+00
18	6	18	2026-11-23	excused	Demo: approved absence	2026-11-23 03:10:00+00	22	2026-11-23 03:10:00+00
19	6	19	2026-11-23	present		2026-11-23 03:10:00+00	23	2026-11-23 03:10:00+00
20	5	12	2026-11-24	present		2026-11-24 03:10:00+00	16	2026-11-24 03:10:00+00
21	5	13	2026-11-24	absent	Demo: absent from class	2026-11-24 03:10:00+00	17	2026-11-24 03:10:00+00
22	5	14	2026-11-24	present		2026-11-24 03:10:00+00	18	2026-11-24 03:10:00+00
23	5	15	2026-11-24	present		2026-11-24 03:10:00+00	19	2026-11-24 03:10:00+00
24	6	16	2026-11-24	present		2026-11-24 03:10:00+00	20	2026-11-24 03:10:00+00
25	6	17	2026-11-24	absent	Demo: absent from class	2026-11-24 03:10:00+00	21	2026-11-24 03:10:00+00
26	6	18	2026-11-24	present		2026-11-24 03:10:00+00	22	2026-11-24 03:10:00+00
27	6	19	2026-11-24	present		2026-11-24 03:10:00+00	23	2026-11-24 03:10:00+00
28	5	12	2026-11-25	present		2026-11-25 03:10:00+00	16	2026-11-25 03:10:00+00
29	5	13	2026-11-25	present		2026-11-25 03:10:00+00	17	2026-11-25 03:10:00+00
30	5	14	2026-11-25	present		2026-11-25 03:10:00+00	18	2026-11-25 03:10:00+00
31	5	15	2026-11-25	late	Demo: arrived after registration	2026-11-25 03:10:00+00	19	2026-11-25 03:10:00+00
32	6	16	2026-11-25	present		2026-11-25 03:10:00+00	20	2026-11-25 03:10:00+00
33	6	17	2026-11-25	present		2026-11-25 03:10:00+00	21	2026-11-25 03:10:00+00
34	6	18	2026-11-25	present		2026-11-25 03:10:00+00	22	2026-11-25 03:10:00+00
35	6	19	2026-11-25	absent	Demo: absent from class	2026-11-25 03:10:00+00	23	2026-11-25 03:10:00+00
36	5	12	2026-11-26	present		2026-11-26 03:10:00+00	16	2026-11-26 03:10:00+00
37	5	13	2026-11-26	excused	Demo: approved absence	2026-11-26 03:10:00+00	17	2026-11-26 03:10:00+00
38	5	14	2026-11-26	present		2026-11-26 03:10:00+00	18	2026-11-26 03:10:00+00
39	5	15	2026-11-26	present		2026-11-26 03:10:00+00	19	2026-11-26 03:10:00+00
40	6	16	2026-11-26	present		2026-11-26 03:10:00+00	20	2026-11-26 03:10:00+00
41	6	17	2026-11-26	late	Demo: arrived after registration	2026-11-26 03:10:00+00	21	2026-11-26 03:10:00+00
42	6	18	2026-11-26	present		2026-11-26 03:10:00+00	22	2026-11-26 03:10:00+00
43	6	19	2026-11-26	present		2026-11-26 03:10:00+00	23	2026-11-26 03:10:00+00
44	5	12	2026-11-29	late	Demo: arrived after registration	2026-11-29 03:10:00+00	16	2026-11-29 03:10:00+00
45	5	13	2026-11-29	present		2026-11-29 03:10:00+00	17	2026-11-29 03:10:00+00
46	5	14	2026-11-29	present		2026-11-29 03:10:00+00	18	2026-11-29 03:10:00+00
47	5	15	2026-11-29	present		2026-11-29 03:10:00+00	19	2026-11-29 03:10:00+00
48	6	16	2026-11-29	late	Demo: arrived after registration	2026-11-29 03:10:00+00	20	2026-11-29 03:10:00+00
49	6	17	2026-11-29	present		2026-11-29 03:10:00+00	21	2026-11-29 03:10:00+00
50	6	18	2026-11-29	present		2026-11-29 03:10:00+00	22	2026-11-29 03:10:00+00
51	6	19	2026-11-29	present		2026-11-29 03:10:00+00	23	2026-11-29 03:10:00+00
52	5	12	2026-11-30	present		2026-11-30 03:10:00+00	16	2026-11-30 03:10:00+00
53	5	13	2026-11-30	present		2026-11-30 03:10:00+00	17	2026-11-30 03:10:00+00
54	5	14	2026-11-30	excused	Demo: approved absence	2026-11-30 03:10:00+00	18	2026-11-30 03:10:00+00
55	5	15	2026-11-30	present		2026-11-30 03:10:00+00	19	2026-11-30 03:10:00+00
56	6	16	2026-11-30	present		2026-11-30 03:10:00+00	20	2026-11-30 03:10:00+00
57	6	17	2026-11-30	present		2026-11-30 03:10:00+00	21	2026-11-30 03:10:00+00
58	6	18	2026-11-30	late	Demo: arrived after registration	2026-11-30 03:10:00+00	22	2026-11-30 03:10:00+00
59	6	19	2026-11-30	present		2026-11-30 03:10:00+00	23	2026-11-30 03:10:00+00
60	5	12	2026-12-01	present		2026-12-01 03:10:00+00	16	2026-12-01 03:10:00+00
61	5	13	2026-12-01	absent	Demo: absent from class	2026-12-01 03:10:00+00	17	2026-12-01 03:10:00+00
62	5	14	2026-12-01	present		2026-12-01 03:10:00+00	18	2026-12-01 03:10:00+00
63	5	15	2026-12-01	present		2026-12-01 03:10:00+00	19	2026-12-01 03:10:00+00
64	6	16	2026-12-01	present		2026-12-01 03:10:00+00	20	2026-12-01 03:10:00+00
65	6	17	2026-12-01	present		2026-12-01 03:10:00+00	21	2026-12-01 03:10:00+00
66	6	18	2026-12-01	present		2026-12-01 03:10:00+00	22	2026-12-01 03:10:00+00
67	6	19	2026-12-01	present		2026-12-01 03:10:00+00	23	2026-12-01 03:10:00+00
68	5	12	2026-12-02	present		2026-12-02 03:10:00+00	16	2026-12-02 03:10:00+00
69	5	13	2026-12-02	present		2026-12-02 03:10:00+00	17	2026-12-02 03:10:00+00
70	5	14	2026-12-02	present		2026-12-02 03:10:00+00	18	2026-12-02 03:10:00+00
71	5	15	2026-12-02	absent	Demo: absent from class	2026-12-02 03:10:00+00	19	2026-12-02 03:10:00+00
72	6	16	2026-12-02	present		2026-12-02 03:10:00+00	20	2026-12-02 03:10:00+00
73	6	17	2026-12-02	present		2026-12-02 03:10:00+00	21	2026-12-02 03:10:00+00
74	6	18	2026-12-02	present		2026-12-02 03:10:00+00	22	2026-12-02 03:10:00+00
75	6	19	2026-12-02	absent	Demo: absent from class	2026-12-02 03:10:00+00	23	2026-12-02 03:10:00+00
76	5	12	2026-12-03	present		2026-12-03 03:10:00+00	16	2026-12-03 03:10:00+00
77	5	13	2026-12-03	late	Demo: arrived after registration	2026-12-03 03:10:00+00	17	2026-12-03 03:10:00+00
78	5	14	2026-12-03	present		2026-12-03 03:10:00+00	18	2026-12-03 03:10:00+00
79	5	15	2026-12-03	present		2026-12-03 03:10:00+00	19	2026-12-03 03:10:00+00
80	6	16	2026-12-03	present		2026-12-03 03:10:00+00	20	2026-12-03 03:10:00+00
81	6	17	2026-12-03	late	Demo: arrived after registration	2026-12-03 03:10:00+00	21	2026-12-03 03:10:00+00
82	6	18	2026-12-03	present		2026-12-03 03:10:00+00	22	2026-12-03 03:10:00+00
83	6	19	2026-12-03	present		2026-12-03 03:10:00+00	23	2026-12-03 03:10:00+00
84	5	12	2026-12-06	late	Demo: arrived after registration	2026-12-06 03:10:00+00	16	2026-12-06 03:10:00+00
85	5	13	2026-12-06	present		2026-12-06 03:10:00+00	17	2026-12-06 03:10:00+00
86	5	14	2026-12-06	present		2026-12-06 03:10:00+00	18	2026-12-06 03:10:00+00
87	5	15	2026-12-06	present		2026-12-06 03:10:00+00	19	2026-12-06 03:10:00+00
88	6	16	2026-12-06	absent	Demo: absent from class	2026-12-06 03:10:00+00	20	2026-12-06 03:10:00+00
89	6	17	2026-12-06	present		2026-12-06 03:10:00+00	21	2026-12-06 03:10:00+00
90	6	18	2026-12-06	present		2026-12-06 03:10:00+00	22	2026-12-06 03:10:00+00
91	6	19	2026-12-06	present		2026-12-06 03:10:00+00	23	2026-12-06 03:10:00+00
\.


--
-- Data for Name: attendance_corrections; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.attendance_corrections (id, attendance_id, requested_by, original_updated_at, original_status, new_status, reason, status, reviewed_by, reviewed_at, created_at) FROM stdin;
1	77	10	2026-12-03 03:10:00+00	late	present	Demo: student arrival was recorded after the register closed	pending	\N	\N	2026-12-03 08:00:00+00
2	81	11	2026-12-03 03:10:00+00	late	present	Demo: requested a change after the attendance sheet was filed	rejected	1	2026-12-03 10:00:00+00	2026-12-03 08:00:00+00
\.


--
-- Data for Name: audit_logs; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.audit_logs (id, actor_id, action, entity_type, entity_id, created_at) FROM stdin;
1	1	seed_demo	academic_period	1	2026-12-05 20:43:31.344283+00
2	1	create	timetable	1	2026-12-05 20:43:31.344283+00
3	1	create	timetable	2	2026-12-05 20:43:31.344283+00
4	1	create	timetable	3	2026-12-05 20:43:31.344283+00
5	1	create	timetable	4	2026-12-05 20:43:31.344283+00
6	1	create	timetable	5	2026-12-05 20:43:31.344283+00
7	1	create	timetable	6	2026-12-05 20:43:31.344283+00
8	1	create	timetable	7	2026-12-05 20:43:31.344283+00
9	1	create	timetable	8	2026-12-05 20:43:31.344283+00
10	1	create	timetable	9	2026-12-05 20:43:31.344283+00
11	1	create	timetable	10	2026-12-05 20:43:31.344283+00
12	1	create	timetable	11	2026-12-05 20:43:31.344283+00
13	1	create	timetable	12	2026-12-05 20:43:31.344283+00
14	1	create	timetable	13	2026-12-05 20:43:31.344283+00
15	1	create	timetable	14	2026-12-05 20:43:31.344283+00
16	1	create	timetable	15	2026-12-05 20:43:31.344283+00
17	1	create	timetable	16	2026-12-05 20:43:31.344283+00
18	1	create	timetable	17	2026-12-05 20:43:31.344283+00
19	1	create	timetable	18	2026-12-05 20:43:31.344283+00
20	1	create	timetable	19	2026-12-05 20:43:31.344283+00
21	1	create	timetable	20	2026-12-05 20:43:31.344283+00
22	1	create	timetable	21	2026-12-05 20:43:31.344283+00
23	1	create	timetable	22	2026-12-05 20:43:31.344283+00
24	1	create	timetable	23	2026-12-05 20:43:31.344283+00
25	1	create	timetable	24	2026-12-05 20:43:31.344283+00
26	1	create	timetable	25	2026-12-05 20:43:31.344283+00
27	1	create	timetable	26	2026-12-05 20:43:31.344283+00
28	1	create	timetable	27	2026-12-05 20:43:31.344283+00
29	1	create	timetable	28	2026-12-05 20:43:31.344283+00
30	1	create	timetable	29	2026-12-05 20:43:31.344283+00
31	1	create	timetable	30	2026-12-05 20:43:31.344283+00
32	1	create	timetable	31	2026-12-05 20:43:31.344283+00
33	1	create	timetable	32	2026-12-05 20:43:31.344283+00
34	1	create	timetable	33	2026-12-05 20:43:31.344283+00
35	1	create	timetable	34	2026-12-05 20:43:31.344283+00
36	1	create	timetable	35	2026-12-05 20:43:31.344283+00
37	1	create	timetable	36	2026-12-05 20:43:31.344283+00
38	1	create	timetable	37	2026-12-05 20:43:31.344283+00
39	1	create	timetable	38	2026-12-05 20:43:31.344283+00
40	1	create	timetable	39	2026-12-05 20:43:31.344283+00
41	1	create	timetable	40	2026-12-05 20:43:31.344283+00
42	1	mark	teacher_attendance	11	2026-12-05 20:43:31.344283+00
43	1	mark	teacher_attendance	10	2026-12-05 20:43:31.344283+00
44	1	create	announcement	4	2026-12-05 20:43:31.344283+00
45	1	create	announcement	5	2026-12-05 20:43:31.344283+00
46	1	create	announcement	6	2026-12-05 20:43:31.344283+00
47	1	create	announcement	7	2026-12-05 20:43:31.344283+00
48	1	create	admission	1	2026-12-05 20:43:31.344283+00
49	1	approved	admission	2	2026-12-05 20:43:31.344283+00
50	1	rejected	admission	3	2026-12-05 20:43:31.344283+00
51	1	admitted	admission	4	2026-12-05 20:43:31.344283+00
52	1	approved	leave_request	1	2026-12-05 20:43:31.344283+00
53	1	request	leave_request	2	2026-12-05 20:43:31.344283+00
54	1	rejected	leave_request	3	2026-12-05 20:43:31.344283+00
55	10	request	attendance_correction	1	2026-12-05 20:43:31.344283+00
56	1	rejected	attendance_correction	2	2026-12-05 20:43:31.344283+00
\.


--
-- Data for Name: auth_login_attempts; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.auth_login_attempts (user_id, window_started_at, attempts) FROM stdin;
\.


--
-- Data for Name: auth_refresh_tokens; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.auth_refresh_tokens (token_hash, session_id, consumed_at) FROM stdin;
4dfc32df85ea188c201fe6747e9a679bf2357d1ddb931e90651423cd871b31fc	N_avdLDqUWJaaC13q0GPG4fsRf4MmFv3b0LZpI1ofso	\N
432c40a6c1da0defc04e95e830be5b9b07add0f9a397b6a9b0cb05f816558925	JKyYnjzBbm7ngmVziztij3OS5oq_dh6R7Q2SO17Vhq0	\N
f90376f22af72a1f209ed8f3d231e3e60aceb0f95cc13abcf70cb435a010d815	DjkuE57al0aY7WQT_Gd3KpyeME0bcWQIufvRhQTIyqU	\N
cb73b8507a5e10b55b0cb1205f4358c0ab7f846c229a75ff3eec6bd8e699ae4f	_xNbP5lc9EgYrx4-AWm3rW8ZJeVlZv_bS4SmcGxSFBU	\N
9fea29ad124ea3884634d8cffc3d802cbad5e5e5b14526bffc65ccbac5ae5717	Qw866I-OwIm5y6RNKQDj_yTvNoRNDcpJWIad3wRRe7U	\N
04e114940b0bb71a91059c26ba0ceae4f829324c8874ddcbf17a42995a24f257	J6IrghMyWcKSRS-uF0Z5jW1Z9Xbpf0Zl1eSsoWBtpjU	\N
53738588cd2b9b0c0c67879edaf1e1bbc47d53ba8c1720f5a8ed896e486248d5	84mCNiImWBDsiAsite81TrgIr2zpaOBsoo6ILp7k4vg	2026-12-05 21:05:03.591906+00
f45c223a4562a46b4f1f8458f282f756c30988658880329f7f72114009a2844f	84mCNiImWBDsiAsite81TrgIr2zpaOBsoo6ILp7k4vg	\N
1a3f76fb9a341728d267ea0fe58b1499f28ea3022a0862cb63423c1bbcb9b4b1	SpfbW6F0ZsNmOQ3XNcsPvcm7LOzv7APL_K2tzGpFV8Q	2026-12-05 21:18:18.11677+00
c17b888e4539186c3b8ed3195fb6d63f5f73c3cd3697ad02f99708f0752b44dd	SpfbW6F0ZsNmOQ3XNcsPvcm7LOzv7APL_K2tzGpFV8Q	2026-12-05 21:24:16.857037+00
c1aea588c258b3e15c654812cedbf36eacc084607ea0ddb0b09801780acf8092	SpfbW6F0ZsNmOQ3XNcsPvcm7LOzv7APL_K2tzGpFV8Q	\N
17c4e943d912e3a07ab1ccd80be9f7e14de0446f21d4bc9697bedcf631b9ee87	gOL1GTgTYtFYZmMeaSRpW8r0tCUSm2Lv1V8vXjWy8-8	\N
af5e77ecd2781de6779c7b28703f81334acd27986baff233cace0b3f66609d27	KtQRERzMsQ1Yw9SdFk8GD9Cn1eyaHETvLX1jQiAOUT4	2026-12-05 21:31:49.083647+00
ebf8d65d6b8b8ed2989da9f1ca67669defcd19502626beb6584ec1f0446b8190	KtQRERzMsQ1Yw9SdFk8GD9Cn1eyaHETvLX1jQiAOUT4	\N
5118a2e3dc15ec655a77abc357f3666a85002df0d212cff5033303699712bd26	2UisVq04pruu8_1LzBll_B0cJgd8QkC3l7B6p1lqkwQ	\N
80097302dd6eda93788ce358e5ff2f94b712bfac6529a364b71851ef98077732	A3gfcRWfo6mdLk4wasyo0L_Jd5OEub2UF_u_aFjz_YU	2026-12-05 21:46:45.964608+00
dc9e9d9b97c6ea34fc72df7bdefa1255bc8dbe59fe122ef29ab8203f050968c3	A3gfcRWfo6mdLk4wasyo0L_Jd5OEub2UF_u_aFjz_YU	2026-12-05 21:46:47.651538+00
1a8467e2ca5286e25cd828d59719b91003e608f4c52b1ce9bf9e2334e56fb856	A3gfcRWfo6mdLk4wasyo0L_Jd5OEub2UF_u_aFjz_YU	2026-12-05 21:56:28.530453+00
49c4bd204f6b55d37ce01508bd33f8dffaf7c1378dd23766f4721ffcd3162a1b	A3gfcRWfo6mdLk4wasyo0L_Jd5OEub2UF_u_aFjz_YU	2026-12-06 02:46:36.219653+00
75e12b0a83a2fdf7b568c2904770e26b3838a0256e8a109f982a99aede5911d1	A3gfcRWfo6mdLk4wasyo0L_Jd5OEub2UF_u_aFjz_YU	\N
d94e6ac953e7959aa374210c71e2b8d25452b0247745bb3a92f15328c34976a7	eDRrLEwCZ0lmYROfDlGvgromw5Ysm0yUlBpebDbYimw	\N
\.


--
-- Data for Name: auth_sessions; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.auth_sessions (id, user_id, expires_at, revoked_at) FROM stdin;
N_avdLDqUWJaaC13q0GPG4fsRf4MmFv3b0LZpI1ofso	1	2026-12-19 20:43:08.861776+00	2026-12-05 20:43:08.940921+00
JKyYnjzBbm7ngmVziztij3OS5oq_dh6R7Q2SO17Vhq0	1	2026-12-19 20:44:25.941697+00	2026-12-05 20:44:26.03014+00
DjkuE57al0aY7WQT_Gd3KpyeME0bcWQIufvRhQTIyqU	10	2026-12-19 20:44:26.243473+00	2026-12-05 20:44:26.251708+00
_xNbP5lc9EgYrx4-AWm3rW8ZJeVlZv_bS4SmcGxSFBU	12	2026-12-19 20:44:26.465887+00	2026-12-05 20:44:26.47677+00
Qw866I-OwIm5y6RNKQDj_yTvNoRNDcpJWIad3wRRe7U	1	2026-12-19 20:45:02.958284+00	2026-12-05 20:45:48.358993+00
J6IrghMyWcKSRS-uF0Z5jW1Z9Xbpf0Zl1eSsoWBtpjU	12	2026-12-19 20:46:09.987393+00	2026-12-05 20:46:28.455431+00
84mCNiImWBDsiAsite81TrgIr2zpaOBsoo6ILp7k4vg	1	2026-12-19 20:55:51.902738+00	2026-12-05 21:05:41.396054+00
SpfbW6F0ZsNmOQ3XNcsPvcm7LOzv7APL_K2tzGpFV8Q	12	2026-12-19 21:12:26.903313+00	2026-12-05 21:26:31.163985+00
gOL1GTgTYtFYZmMeaSRpW8r0tCUSm2Lv1V8vXjWy8-8	12	2026-12-19 21:27:43.516785+00	2026-12-05 21:28:44.098318+00
KtQRERzMsQ1Yw9SdFk8GD9Cn1eyaHETvLX1jQiAOUT4	12	2026-12-19 21:31:22.65253+00	2026-12-05 21:32:08.833327+00
2UisVq04pruu8_1LzBll_B0cJgd8QkC3l7B6p1lqkwQ	12	2026-12-19 21:32:28.938304+00	2026-12-05 21:34:22.24794+00
A3gfcRWfo6mdLk4wasyo0L_Jd5OEub2UF_u_aFjz_YU	12	2026-12-19 21:39:01.450587+00	2026-12-06 02:47:21.510785+00
eDRrLEwCZ0lmYROfDlGvgromw5Ysm0yUlBpebDbYimw	12	2026-12-20 02:48:18.611998+00	\N
\.


--
-- Data for Name: class_subjects; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.class_subjects (class_id, subject_id) FROM stdin;
5	178
5	174
5	171
5	172
6	176
6	173
6	177
6	175
\.


--
-- Data for Name: classes; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.classes (id, name, section, teacher_id, room, schedule, created_at, archived_at, academic_period_id, curriculum_level_id) FROM stdin;
1	Advanced Calculus	Section 10-A	2	Room 301	Mon, Wed, Fri (09:00 - 10:30)	2026-12-05 16:31:40.55918+00	2026-12-05 20:39:58.526746+00	\N	\N
2	Classical Physics	Section 11-B	3	Science Lab 2	Tue, Thu (10:00 - 11:30)	2026-12-05 16:31:40.55918+00	2026-12-05 20:39:58.526746+00	\N	\N
3	World Literature	Section 10-A	4	Hall A	Mon, Wed (11:00 - 12:30)	2026-12-05 16:31:40.55918+00	2026-12-05 20:39:58.526746+00	\N	\N
4	Introduction to Computer Science	Section 11-A	3	Lab 1	Fri (13:00 - 15:00)	2026-12-05 16:31:40.55918+00	2026-12-05 20:39:58.526746+00	\N	\N
5	Class 5 - Demo	A	10	Demo Room 5A	Sunday to Thursday	2026-12-05 20:43:31.344283+00	\N	1	5
6	Class 6 - Demo	A	11	Demo Room 6A	Sunday to Thursday	2026-12-05 20:43:31.344283+00	\N	1	6
\.


--
-- Data for Name: curriculum_courses; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.curriculum_courses (id, semester_id, course_code, title, theory_hours, lab_hours, credits, prerequisite, is_option, academic_group, archived_at) FROM stdin;
72	1	BAN-101	Bangla	4	0	4.0		f	General	\N
73	1	ENG-101	English	4	0	4.0		f	General	\N
74	1	MAT-101	Mathematics	4	0	4.0		f	General	\N
75	2	BAN-101	Bangla	4	0	4.0		f	General	\N
76	2	ENG-101	English	4	0	4.0		f	General	\N
77	2	MAT-101	Mathematics	4	0	4.0		f	General	\N
78	3	BAN-301	Bangla	4	0	4.0		f	General	\N
79	3	ENG-301	English	4	0	4.0		f	General	\N
80	3	MAT-301	Mathematics	4	0	4.0		f	General	\N
81	3	SCI-301	Elementary Science	3	0	3.0		f	General	\N
82	3	BGS-301	Bangladesh and Global Studies (BGS)	3	0	3.0		f	General	\N
83	3	REL-301	Religion and Moral Education	2	0	2.0		f	General	\N
84	4	BAN-301	Bangla	4	0	4.0		f	General	\N
85	4	ENG-301	English	4	0	4.0		f	General	\N
86	4	MAT-301	Mathematics	4	0	4.0		f	General	\N
87	4	SCI-301	Elementary Science	3	0	3.0		f	General	\N
88	4	BGS-301	Bangladesh and Global Studies (BGS)	3	0	3.0		f	General	\N
89	4	REL-301	Religion and Moral Education	2	0	2.0		f	General	\N
90	5	BAN-301	Bangla	4	0	4.0		f	General	\N
91	5	ENG-301	English	4	0	4.0		f	General	\N
92	5	MAT-301	Mathematics	4	0	4.0		f	General	\N
93	5	SCI-301	Elementary Science	3	0	3.0		f	General	\N
94	5	BGS-301	Bangladesh and Global Studies (BGS)	3	0	3.0		f	General	\N
95	5	REL-301	Religion and Moral Education	2	0	2.0		f	General	\N
96	6	BAN-601	Bangla (1st & 2nd Paper)	4	0	4.0		f	General	\N
97	6	ENG-601	English (1st & 2nd Paper)	4	0	4.0		f	General	\N
98	6	MAT-601	Mathematics	4	0	4.0		f	General	\N
99	6	SCI-601	General Science	3	0	3.0		f	General	\N
100	6	BGS-601	Bangladesh and Global Studies (BGS)	3	0	3.0		f	General	\N
101	6	ICT-601	ICT	2	1	2.0		f	General	\N
102	6	REL-601	Religion and Moral Education	2	0	2.0		f	General	\N
103	6	AGR-601	Agriculture Studies	2	0	2.0		t	General	\N
104	6	HOM-601	Home Science	2	0	2.0		t	General	\N
105	7	BAN-601	Bangla (1st & 2nd Paper)	4	0	4.0		f	General	\N
106	7	ENG-601	English (1st & 2nd Paper)	4	0	4.0		f	General	\N
107	7	MAT-601	Mathematics	4	0	4.0		f	General	\N
108	7	SCI-601	General Science	3	0	3.0		f	General	\N
109	7	BGS-601	Bangladesh and Global Studies (BGS)	3	0	3.0		f	General	\N
110	7	ICT-601	ICT	2	1	2.0		f	General	\N
111	7	REL-601	Religion and Moral Education	2	0	2.0		f	General	\N
112	7	AGR-601	Agriculture Studies	2	0	2.0		t	General	\N
113	7	HOM-601	Home Science	2	0	2.0		t	General	\N
114	8	BAN-601	Bangla (1st & 2nd Paper)	4	0	4.0		f	General	\N
115	8	ENG-601	English (1st & 2nd Paper)	4	0	4.0		f	General	\N
116	8	MAT-601	Mathematics	4	0	4.0		f	General	\N
117	8	SCI-601	General Science	3	0	3.0		f	General	\N
118	8	BGS-601	Bangladesh and Global Studies (BGS)	3	0	3.0		f	General	\N
119	8	ICT-601	ICT	2	1	2.0		f	General	\N
120	8	REL-601	Religion and Moral Education	2	0	2.0		f	General	\N
121	8	AGR-601	Agriculture Studies	2	0	2.0		t	General	\N
122	8	HOM-601	Home Science	2	0	2.0		t	General	\N
123	17	BAN-901	Bangla (1st & 2nd Paper)	4	0	4.0		f	General	\N
124	17	ENG-901	English (1st & 2nd Paper)	4	0	4.0		f	General	\N
125	17	MAT-901	Mathematics	4	0	4.0		f	General	\N
126	17	ICT-901	ICT	2	1	2.0		f	General	\N
127	17	REL-901	Religion and Moral Education	2	0	2.0		f	General	\N
128	17	PHY-901	Physics	3	1	4.0		f	Science	\N
129	17	CHE-901	Chemistry	3	1	4.0		f	Science	\N
130	17	BGS-901	Bangladesh and Global Studies (BGS)	3	0	3.0		f	Science	\N
131	17	BIO-901	Biology	3	1	4.0		t	Science	\N
132	17	HMT-901	Higher Mathematics	3	1	4.0		t	Science	\N
133	17	AGR-901	Agriculture Studies	2	0	2.0		t	Science	\N
134	17	ACC-901	Accounting	4	0	4.0		f	Business Studies	\N
135	17	FIN-901	Finance & Banking	3	0	3.0		f	Business Studies	\N
136	17	BUS-901	Business Entrepreneurship	3	0	3.0		f	Business Studies	\N
137	17	SCI-901	General Science	3	0	3.0		f	Business Studies	\N
138	17	AGR-902	Agriculture Studies	2	0	2.0		t	Business Studies	\N
139	17	HOM-902	Home Science	2	0	2.0		t	Business Studies	\N
140	17	HIS-901	History of Bangladesh & World Civilization	3	0	3.0		f	Humanities	\N
141	17	GEO-901	Geography & Environment	3	0	3.0		f	Humanities	\N
142	17	CIV-901	Civics & Citizenship	3	0	3.0		f	Humanities	\N
143	17	SCI-902	General Science	3	0	3.0		f	Humanities	\N
144	17	ECO-901	Economics	3	0	3.0		t	Humanities	\N
145	17	AGR-903	Agriculture Studies	2	0	2.0		t	Humanities	\N
146	17	HOM-903	Home Science	2	0	2.0		t	Humanities	\N
147	18	BAN-901	Bangla (1st & 2nd Paper)	4	0	4.0		f	General	\N
148	18	ENG-901	English (1st & 2nd Paper)	4	0	4.0		f	General	\N
149	18	MAT-901	Mathematics	4	0	4.0		f	General	\N
150	18	ICT-901	ICT	2	1	2.0		f	General	\N
151	18	REL-901	Religion and Moral Education	2	0	2.0		f	General	\N
152	18	PHY-901	Physics	3	1	4.0		f	Science	\N
153	18	CHE-901	Chemistry	3	1	4.0		f	Science	\N
154	18	BGS-901	Bangladesh and Global Studies (BGS)	3	0	3.0		f	Science	\N
155	18	BIO-901	Biology	3	1	4.0		t	Science	\N
156	18	HMT-901	Higher Mathematics	3	1	4.0		t	Science	\N
157	18	AGR-901	Agriculture Studies	2	0	2.0		t	Science	\N
158	18	ACC-901	Accounting	4	0	4.0		f	Business Studies	\N
159	18	FIN-901	Finance & Banking	3	0	3.0		f	Business Studies	\N
160	18	BUS-901	Business Entrepreneurship	3	0	3.0		f	Business Studies	\N
161	18	SCI-901	General Science	3	0	3.0		f	Business Studies	\N
162	18	AGR-902	Agriculture Studies	2	0	2.0		t	Business Studies	\N
163	18	HOM-902	Home Science	2	0	2.0		t	Business Studies	\N
164	18	HIS-901	History of Bangladesh & World Civilization	3	0	3.0		f	Humanities	\N
165	18	GEO-901	Geography & Environment	3	0	3.0		f	Humanities	\N
166	18	CIV-901	Civics & Citizenship	3	0	3.0		f	Humanities	\N
167	18	SCI-902	General Science	3	0	3.0		f	Humanities	\N
168	18	ECO-901	Economics	3	0	3.0		t	Humanities	\N
169	18	AGR-903	Agriculture Studies	2	0	2.0		t	Humanities	\N
170	18	HOM-903	Home Science	2	0	2.0		t	Humanities	\N
1	1	CSE 133	Structured Programming Language	3	0	3.0		f	General	2026-12-05 20:39:58.526746+00
2	1	CSE 134	Structured Programming Language Lab	0	6	3.0		f	General	2026-12-05 20:39:58.526746+00
3	1	CSE 143	Discrete Mathematics	3	0	3.0		f	General	2026-12-05 20:39:58.526746+00
4	1	EEE 109D	Electrical Circuits	3	0	3.0		f	General	2026-12-05 20:39:58.526746+00
5	1	EEE 110D	Electrical Circuits Lab	0	3	1.5		f	General	2026-12-05 20:39:58.526746+00
6	1	MAT 101D	Coordinate Geometry And Linear Algebra	3	0	3.0		f	General	2026-12-05 20:39:58.526746+00
7	1	ENG 101D	Effective Communication in English	2	0	2.0		f	General	2026-12-05 20:39:58.526746+00
8	1	ENG 102D	English Language Lab 1	0	2	1.0		f	General	2026-12-05 20:39:58.526746+00
9	1	SSS 100D	History of the Emergence of Independent Bangladesh	3	0	3.0		f	General	2026-12-05 20:39:58.526746+00
10	2	CSE 137	Data Structure	3	0	3.0	CSE 133	f	General	2026-12-05 20:39:58.526746+00
11	2	CSE 138	Data Structure Lab	0	4	2.0		f	General	2026-12-05 20:39:58.526746+00
12	2	CSE 147	Engineering Ethics and Cyber Law	2	0	2.0		f	General	2026-12-05 20:39:58.526746+00
13	2	CSE 150	Project Work I	0	2	1.0		f	General	2026-12-05 20:39:58.526746+00
14	2	EEE 111D	Electronic Devices and Circuits	3	0	3.0	EEE 109D	f	General	2026-12-05 20:39:58.526746+00
15	2	EEE 112D	Electronic Devices and Circuits Lab	0	3	1.5		f	General	2026-12-05 20:39:58.526746+00
16	2	IPE 106D	Engineering Graphics	0	3	1.5		f	General	2026-12-05 20:39:58.526746+00
17	2	IPE 108D	Workshop Practice	0	2	1.0		f	General	2026-12-05 20:39:58.526746+00
18	2	PHY 103D	Mechanics, Wave, Heat & Thermodynamics	3	0	3.0		f	General	2026-12-05 20:39:58.526746+00
19	2	MAT 103D	Calculus	3	0	3.0		f	General	2026-12-05 20:39:58.526746+00
20	3	CSE 233	Object Oriented Programming Language	3	0	3.0	CSE 133	f	General	2026-12-05 20:39:58.526746+00
21	3	CSE 234	Object Oriented Programming Language Lab	0	4	2.0		f	General	2026-12-05 20:39:58.526746+00
22	3	CSE 237	Algorithm Design & Analysis	3	0	3.0	CSE 137	f	General	2026-12-05 20:39:58.526746+00
23	3	CSE 238	Algorithm Design & Analysis Lab	0	4	2.0		f	General	2026-12-05 20:39:58.526746+00
24	3	BUS 203	Cost and Management Accounting	3	0	3.0		f	General	2026-12-05 20:39:58.526746+00
25	3	PHY 202D	Basic Physics Lab	0	3	1.5		f	General	2026-12-05 20:39:58.526746+00
26	3	STA 202D	Basic Statistics & Probability	3	0	3.0		f	General	2026-12-05 20:39:58.526746+00
27	4	CSE 239	Numerical Analysis	2	0	2.0		f	General	2026-12-05 20:39:58.526746+00
28	4	CSE 240	Numerical Analysis Lab	0	3	1.5		f	General	2026-12-05 20:39:58.526746+00
29	4	CSE 241	Introduction to Data Science	2	0	2.0		f	General	2026-12-05 20:39:58.526746+00
30	4	CSE 242	Introduction to Data Science Lab	0	3	1.5		f	General	2026-12-05 20:39:58.526746+00
31	4	CSE 247	Theory of Computation	3	0	3.0		f	General	2026-12-05 20:39:58.526746+00
32	4	CSE 252	Introduction to Competitive Programming	0	3	1.5		f	General	2026-12-05 20:39:58.526746+00
33	4	EEE 201D	Digital Logic Design	3	0	3.0	EEE 109D, EEE 111D	f	General	2026-12-05 20:39:58.526746+00
34	4	EEE 202D	Digital Logic Design Lab	0	4	2.0		f	General	2026-12-05 20:39:58.526746+00
35	4	ECO 105D	Principles of Economics	3	0	3.0		f	General	2026-12-05 20:39:58.526746+00
36	4	MAT 204D	Complex Variables, Laplace Transform and Fourier Series	3	0	3.0		f	General	2026-12-05 20:39:58.526746+00
37	4	CSE 250	Project Work II	0	2	1.0		f	General	2026-12-05 20:39:58.526746+00
38	5	CSE 333	Database System	3	0	3.0		f	General	2026-12-05 20:39:58.526746+00
39	5	CSE 334	Database System Lab	0	4	2.0		f	General	2026-12-05 20:39:58.526746+00
40	5	CSE 335	Operating System and System Programming	3	0	3.0		f	General	2026-12-05 20:39:58.526746+00
41	5	CSE 336	Operating System and System Programming Lab	0	3	1.5		f	General	2026-12-05 20:39:58.526746+00
42	5	CSE 341	Software Engineering & Design Patterns	3	0	3.0		f	General	2026-12-05 20:39:58.526746+00
43	5	CSE 342	Software Engineering & Design Patterns Lab	0	3	1.5		f	General	2026-12-05 20:39:58.526746+00
44	5	CSE 344	Web Technologies	0	4	2.0		f	General	2026-12-05 20:39:58.526746+00
45	5	CSE 365	Communication Engineering	2	0	2.0		f	General	2026-12-05 20:39:58.526746+00
46	5	CSE 366	Communication Engineering Lab	0	2	1.0		f	General	2026-12-05 20:39:58.526746+00
47	5	CSE 367	Microprocessor and Interfacing	3	0	3.0	EEE 201D	f	General	2026-12-05 20:39:58.526746+00
48	5	CSE 368	Microprocessor and Interfacing Lab	0	3	1.5		f	General	2026-12-05 20:39:58.526746+00
49	6	CSE 325	Digital Signal Processing	3	0	3.0	MAT 103D, MAT 204D	f	General	2026-12-05 20:39:58.526746+00
50	6	CSE 326	Digital Signal Processing Lab	0	3	1.5		f	General	2026-12-05 20:39:58.526746+00
51	6	CSE 329	Computer Architecture	3	0	3.0		f	General	2026-12-05 20:39:58.526746+00
52	6	CSE 337	Artificial Intelligence	3	0	3.0		f	General	2026-12-05 20:39:58.526746+00
53	6	CSE 338	Artificial Intelligence Lab	0	3	1.5		f	General	2026-12-05 20:39:58.526746+00
54	6	CSE 361	Computer Networking	3	0	3.0	CSE 365	f	General	2026-12-05 20:39:58.526746+00
55	6	CSE 362	Computer Networking Lab	0	3	1.5		f	General	2026-12-05 20:39:58.526746+00
56	6	CSE 376	Technical Writing And Presentation	0	4	2.0		f	General	2026-12-05 20:39:58.526746+00
57	6	CSE 350	Project Work III	0	4	2.0		f	General	2026-12-05 20:39:58.526746+00
58	7	CSE 421	Software Project Management	2	0	2.0		f	General	2026-12-05 20:39:58.526746+00
59	7	CSE 461	Introduction to Computer Security	3	0	3.0		f	General	2026-12-05 20:39:58.526746+00
60	7	CSE 462	Introduction to Computer Security Lab	0	3	1.5		f	General	2026-12-05 20:39:58.526746+00
61	7	CSE 475	Machine Learning	3	0	3.0		f	General	2026-12-05 20:39:58.526746+00
62	7	CSE 476	Machine Learning Lab	0	3	1.5		f	General	2026-12-05 20:39:58.526746+00
63	7	CSE 4	Option I	3	0	3.0		t	General	2026-12-05 20:39:58.526746+00
64	7	CSE 4	Option I Lab	0	3	1.5		t	General	2026-12-05 20:39:58.526746+00
65	7	CSE 4	Thesis / Project (CSE 450 Project / CSE 480 Thesis)	0	4	2.0		t	General	2026-12-05 20:39:58.526746+00
66	8	CSE 493	Computer Graphics	3	0	3.0		f	General	2026-12-05 20:39:58.526746+00
67	8	CSE 494	Computer Graphics Lab	0	3	1.5		f	General	2026-12-05 20:39:58.526746+00
68	8	CSE 4	Option II	3	0	3.0		t	General	2026-12-05 20:39:58.526746+00
69	8	CSE 4	Option II Lab	0	3	1.5		t	General	2026-12-05 20:39:58.526746+00
70	8	CSE 4	Thesis / Project (CSE 452 Project / CSE 482 Thesis)	0	8	4.0		t	General	2026-12-05 20:39:58.526746+00
71	8	CSE 484	Viva Voce	0	2	1.0		f	General	2026-12-05 20:39:58.526746+00
171	5	DEMO5-MAT	Mathematics (Demo)	5	0	3.0		f	General	\N
172	5	DEMO5-SCI	Science (Demo)	3	1	3.0		f	General	\N
173	6	DEMO6-ENG	English (Demo)	5	0	3.0		f	General	\N
174	5	DEMO5-ENG	English (Demo)	5	0	3.0		f	General	\N
175	6	DEMO6-SCI	Science (Demo)	3	1	3.0		f	General	\N
176	6	DEMO6-BAN	Bangla (Demo)	5	0	3.0		f	General	\N
177	6	DEMO6-MAT	Mathematics (Demo)	5	0	3.0		f	General	\N
178	5	DEMO5-BAN	Bangla (Demo)	5	0	3.0		f	General	\N
\.


--
-- Data for Name: enrollments; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.enrollments (id, class_id, student_id, enrolled_at, starts_on, ends_on, academic_group, roll_number, optional_subject, optional_subject_id) FROM stdin;
1	1	5	2026-12-05 16:31:40.562306+00	2026-12-05	\N	General			\N
2	1	6	2026-12-05 16:31:40.562306+00	2026-12-05	\N	General			\N
3	1	7	2026-12-05 16:31:40.562306+00	2026-12-05	\N	General			\N
4	1	9	2026-12-05 16:31:40.562306+00	2026-12-05	\N	General			\N
5	2	5	2026-12-05 16:31:40.562306+00	2026-12-05	\N	General			\N
6	2	7	2026-12-05 16:31:40.562306+00	2026-12-05	\N	General			\N
7	2	8	2026-12-05 16:31:40.562306+00	2026-12-05	\N	General			\N
8	3	6	2026-12-05 16:31:40.562306+00	2026-12-05	\N	General			\N
9	3	7	2026-12-05 16:31:40.562306+00	2026-12-05	\N	General			\N
10	3	8	2026-12-05 16:31:40.562306+00	2026-12-05	\N	General			\N
11	3	9	2026-12-05 16:31:40.562306+00	2026-12-05	\N	General			\N
12	4	5	2026-12-05 16:31:40.562306+00	2026-12-05	\N	General			\N
13	4	6	2026-12-05 16:31:40.562306+00	2026-12-05	\N	General			\N
14	4	8	2026-12-05 16:31:40.562306+00	2026-12-05	\N	General			\N
15	4	9	2026-12-05 16:31:40.562306+00	2026-12-05	\N	General			\N
16	5	12	2026-11-22 18:00:00+00	2026-11-23	\N	General	1		\N
17	5	13	2026-11-22 18:00:00+00	2026-11-23	\N	General	2		\N
18	5	14	2026-11-22 18:00:00+00	2026-11-23	\N	General	3		\N
19	5	15	2026-11-22 18:00:00+00	2026-11-23	\N	General	4		\N
20	6	16	2026-11-22 18:00:00+00	2026-11-23	\N	General	1		\N
21	6	17	2026-11-22 18:00:00+00	2026-11-23	\N	General	2		\N
22	6	18	2026-11-22 18:00:00+00	2026-11-23	\N	General	3		\N
23	6	19	2026-11-22 18:00:00+00	2026-11-23	\N	General	4		\N
\.


--
-- Data for Name: exam_candidates; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.exam_candidates (exam_id, class_id, student_id, enrollment_id, student_name) FROM stdin;
1	5	15	19	Rafi Hossain (Demo)
1	5	14	18	Sara Jahan (Demo)
1	5	13	17	Hasan Ahmed (Demo)
1	5	12	16	Nila Rahman (Demo)
2	5	15	19	Rafi Hossain (Demo)
2	5	14	18	Sara Jahan (Demo)
2	5	13	17	Hasan Ahmed (Demo)
2	5	12	16	Nila Rahman (Demo)
3	5	15	19	Rafi Hossain (Demo)
3	5	14	18	Sara Jahan (Demo)
3	5	13	17	Hasan Ahmed (Demo)
3	5	12	16	Nila Rahman (Demo)
5	6	19	23	Tamal Roy (Demo)
5	6	18	22	Rina Das (Demo)
5	6	17	21	Arif Khan (Demo)
5	6	16	20	Maya Islam (Demo)
6	6	19	23	Tamal Roy (Demo)
6	6	18	22	Rina Das (Demo)
6	6	17	21	Arif Khan (Demo)
6	6	16	20	Maya Islam (Demo)
7	6	19	23	Tamal Roy (Demo)
7	6	18	22	Rina Das (Demo)
7	6	17	21	Arif Khan (Demo)
7	6	16	20	Maya Islam (Demo)
\.


--
-- Data for Name: exam_marks; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.exam_marks (id, exam_id, subject_id, student_id, score, max_score, recorded_by, updated_at) FROM stdin;
1	1	172	15	79.00	100.00	10	2026-11-25 08:00:00+00
2	1	172	14	72.75	100.00	10	2026-11-25 08:00:00+00
3	1	172	13	65.50	100.00	10	2026-11-25 08:00:00+00
4	1	172	12	90.25	100.00	10	2026-11-25 08:00:00+00
5	1	171	15	74.75	100.00	10	2026-11-25 08:00:00+00
6	1	171	14	67.50	100.00	10	2026-11-25 08:00:00+00
7	1	171	13	92.25	100.00	10	2026-11-25 08:00:00+00
8	1	171	12	85.00	100.00	10	2026-11-25 08:00:00+00
9	1	174	15	69.50	100.00	10	2026-11-25 08:00:00+00
10	1	174	14	94.25	100.00	10	2026-11-25 08:00:00+00
11	1	174	13	87.00	100.00	10	2026-11-25 08:00:00+00
12	1	174	12	80.75	100.00	10	2026-11-25 08:00:00+00
13	1	178	15	64.25	100.00	10	2026-11-25 08:00:00+00
14	1	178	14	89.00	100.00	10	2026-11-25 08:00:00+00
15	1	178	13	82.75	100.00	10	2026-11-25 08:00:00+00
16	1	178	12	75.50	100.00	10	2026-11-25 08:00:00+00
17	2	172	15	82.00	100.00	10	2026-12-01 08:00:00+00
18	2	172	14	75.75	100.00	10	2026-12-01 08:00:00+00
19	2	172	13	68.50	100.00	10	2026-12-01 08:00:00+00
20	2	172	12	93.25	100.00	10	2026-12-01 08:00:00+00
21	2	171	15	77.75	100.00	10	2026-12-01 08:00:00+00
22	2	171	14	70.50	100.00	10	2026-12-01 08:00:00+00
23	2	171	13	95.25	100.00	10	2026-12-01 08:00:00+00
24	2	171	12	88.00	100.00	10	2026-12-01 08:00:00+00
25	2	174	15	72.50	100.00	10	2026-12-01 08:00:00+00
26	2	174	14	97.25	100.00	10	2026-12-01 08:00:00+00
27	2	174	13	90.00	100.00	10	2026-12-01 08:00:00+00
28	2	174	12	83.75	100.00	10	2026-12-01 08:00:00+00
29	2	178	15	67.25	100.00	10	2026-12-01 08:00:00+00
30	2	178	14	92.00	100.00	10	2026-12-01 08:00:00+00
31	2	178	13	85.75	100.00	10	2026-12-01 08:00:00+00
32	2	178	12	78.50	100.00	10	2026-12-01 08:00:00+00
33	3	172	15	82.00	100.00	10	2026-12-02 08:00:00+00
34	3	172	14	75.75	100.00	10	2026-12-02 08:00:00+00
35	3	172	13	68.50	100.00	10	2026-12-02 08:00:00+00
36	3	172	12	93.25	100.00	10	2026-12-02 08:00:00+00
37	3	171	15	77.75	100.00	10	2026-12-02 08:00:00+00
38	3	171	14	70.50	100.00	10	2026-12-02 08:00:00+00
39	3	171	13	95.25	100.00	10	2026-12-02 08:00:00+00
40	3	171	12	88.00	100.00	10	2026-12-02 08:00:00+00
41	3	174	15	72.50	100.00	10	2026-12-02 08:00:00+00
42	3	174	14	97.25	100.00	10	2026-12-02 08:00:00+00
43	3	174	13	90.00	100.00	10	2026-12-02 08:00:00+00
44	3	174	12	83.75	100.00	10	2026-12-02 08:00:00+00
45	3	178	15	67.25	100.00	10	2026-12-02 08:00:00+00
46	3	178	14	92.00	100.00	10	2026-12-02 08:00:00+00
47	3	178	13	85.75	100.00	10	2026-12-02 08:00:00+00
48	3	178	12	78.50	100.00	10	2026-12-02 08:00:00+00
49	4	174	13	90.00	100.00	10	2026-12-05 20:43:31.344283+00
50	4	174	12	83.75	100.00	10	2026-12-05 20:43:31.344283+00
51	4	178	13	85.75	100.00	10	2026-12-05 20:43:31.344283+00
52	4	178	12	78.50	100.00	10	2026-12-05 20:43:31.344283+00
53	5	175	19	75.00	100.00	11	2026-11-25 08:00:00+00
54	5	175	18	68.75	100.00	11	2026-11-25 08:00:00+00
55	5	175	17	93.50	100.00	11	2026-11-25 08:00:00+00
56	5	175	16	86.25	100.00	11	2026-11-25 08:00:00+00
57	5	177	19	70.75	100.00	11	2026-11-25 08:00:00+00
58	5	177	18	63.50	100.00	11	2026-11-25 08:00:00+00
59	5	177	17	88.25	100.00	11	2026-11-25 08:00:00+00
60	5	177	16	81.00	100.00	11	2026-11-25 08:00:00+00
61	5	173	19	65.50	100.00	11	2026-11-25 08:00:00+00
62	5	173	18	90.25	100.00	11	2026-11-25 08:00:00+00
63	5	173	17	83.00	100.00	11	2026-11-25 08:00:00+00
64	5	173	16	76.75	100.00	11	2026-11-25 08:00:00+00
65	5	176	19	92.25	100.00	11	2026-11-25 08:00:00+00
66	5	176	18	85.00	100.00	11	2026-11-25 08:00:00+00
67	5	176	17	78.75	100.00	11	2026-11-25 08:00:00+00
68	5	176	16	71.50	100.00	11	2026-11-25 08:00:00+00
69	6	175	19	78.00	100.00	11	2026-12-01 08:00:00+00
70	6	175	18	71.75	100.00	11	2026-12-01 08:00:00+00
71	6	175	17	96.50	100.00	11	2026-12-01 08:00:00+00
72	6	175	16	89.25	100.00	11	2026-12-01 08:00:00+00
73	6	177	19	73.75	100.00	11	2026-12-01 08:00:00+00
74	6	177	18	66.50	100.00	11	2026-12-01 08:00:00+00
75	6	177	17	91.25	100.00	11	2026-12-01 08:00:00+00
76	6	177	16	84.00	100.00	11	2026-12-01 08:00:00+00
77	6	173	19	68.50	100.00	11	2026-12-01 08:00:00+00
78	6	173	18	93.25	100.00	11	2026-12-01 08:00:00+00
79	6	173	17	86.00	100.00	11	2026-12-01 08:00:00+00
80	6	173	16	79.75	100.00	11	2026-12-01 08:00:00+00
81	6	176	19	95.25	100.00	11	2026-12-01 08:00:00+00
82	6	176	18	88.00	100.00	11	2026-12-01 08:00:00+00
83	6	176	17	81.75	100.00	11	2026-12-01 08:00:00+00
84	6	176	16	74.50	100.00	11	2026-12-01 08:00:00+00
85	7	175	19	78.00	100.00	11	2026-12-02 08:00:00+00
86	7	175	18	71.75	100.00	11	2026-12-02 08:00:00+00
87	7	175	17	96.50	100.00	11	2026-12-02 08:00:00+00
88	7	175	16	89.25	100.00	11	2026-12-02 08:00:00+00
89	7	177	19	73.75	100.00	11	2026-12-02 08:00:00+00
90	7	177	18	66.50	100.00	11	2026-12-02 08:00:00+00
91	7	177	17	91.25	100.00	11	2026-12-02 08:00:00+00
92	7	177	16	84.00	100.00	11	2026-12-02 08:00:00+00
93	7	173	19	68.50	100.00	11	2026-12-02 08:00:00+00
94	7	173	18	93.25	100.00	11	2026-12-02 08:00:00+00
95	7	173	17	86.00	100.00	11	2026-12-02 08:00:00+00
96	7	173	16	79.75	100.00	11	2026-12-02 08:00:00+00
97	7	176	19	95.25	100.00	11	2026-12-02 08:00:00+00
98	7	176	18	88.00	100.00	11	2026-12-02 08:00:00+00
99	7	176	17	81.75	100.00	11	2026-12-02 08:00:00+00
100	7	176	16	74.50	100.00	11	2026-12-02 08:00:00+00
101	8	173	17	86.00	100.00	11	2026-12-05 20:43:31.344283+00
102	8	173	16	79.75	100.00	11	2026-12-05 20:43:31.344283+00
103	8	176	17	81.75	100.00	11	2026-12-05 20:43:31.344283+00
104	8	176	16	74.50	100.00	11	2026-12-05 20:43:31.344283+00
\.


--
-- Data for Name: exam_subjects; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.exam_subjects (exam_id, subject_id, subject_name, max_score) FROM stdin;
1	178	Bangla (Demo)	100.00
2	178	Bangla (Demo)	100.00
3	178	Bangla (Demo)	100.00
4	178	Bangla (Demo)	100.00
1	174	English (Demo)	100.00
2	174	English (Demo)	100.00
3	174	English (Demo)	100.00
4	174	English (Demo)	100.00
1	171	Mathematics (Demo)	100.00
2	171	Mathematics (Demo)	100.00
3	171	Mathematics (Demo)	100.00
4	171	Mathematics (Demo)	100.00
1	172	Science (Demo)	100.00
2	172	Science (Demo)	100.00
3	172	Science (Demo)	100.00
4	172	Science (Demo)	100.00
5	176	Bangla (Demo)	100.00
6	176	Bangla (Demo)	100.00
7	176	Bangla (Demo)	100.00
8	176	Bangla (Demo)	100.00
5	173	English (Demo)	100.00
6	173	English (Demo)	100.00
7	173	English (Demo)	100.00
8	173	English (Demo)	100.00
5	177	Mathematics (Demo)	100.00
6	177	Mathematics (Demo)	100.00
7	177	Mathematics (Demo)	100.00
8	177	Mathematics (Demo)	100.00
5	175	Science (Demo)	100.00
6	175	Science (Demo)	100.00
7	175	Science (Demo)	100.00
8	175	Science (Demo)	100.00
\.


--
-- Data for Name: exams; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.exams (id, class_id, class_name, academic_period_id, name, exam_date, status, created_by, created_at, submitted_at, approved_at, published_at) FROM stdin;
1	5	Class 5 - Demo A	1	Demo: Week 1 progress check	2026-11-25	published	1	2026-11-23 18:00:00+00	2026-11-26 04:00:00+00	2026-11-27 03:00:00+00	2026-11-27 07:00:00+00
2	5	Class 5 - Demo A	1	Demo: Week 2 progress check	2026-12-01	published	1	2026-11-29 18:00:00+00	2026-12-02 04:00:00+00	2026-12-03 03:00:00+00	2026-12-03 07:00:00+00
3	5	Class 5 - Demo A	1	Demo: Class assessment	2026-12-02	submitted	1	2026-11-30 18:00:00+00	2026-12-03 04:00:00+00	\N	\N
4	5	Class 5 - Demo A	1	Demo: Classroom quiz	2026-12-06	draft	1	2026-12-04 18:00:00+00	\N	\N	\N
5	6	Class 6 - Demo A	1	Demo: Week 1 progress check	2026-11-25	published	1	2026-11-23 18:00:00+00	2026-11-26 04:00:00+00	2026-11-27 03:00:00+00	2026-11-27 07:00:00+00
6	6	Class 6 - Demo A	1	Demo: Week 2 progress check	2026-12-01	published	1	2026-11-29 18:00:00+00	2026-12-02 04:00:00+00	2026-12-03 03:00:00+00	2026-12-03 07:00:00+00
7	6	Class 6 - Demo A	1	Demo: Class assessment	2026-12-02	approved	1	2026-11-30 18:00:00+00	2026-12-03 04:00:00+00	2026-12-04 03:00:00+00	\N
8	6	Class 6 - Demo A	1	Demo: Classroom quiz	2026-12-06	draft	1	2026-12-04 18:00:00+00	\N	\N	\N
\.


--
-- Data for Name: fee_invoices; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.fee_invoices (id, student_id, title, description, amount, due_date, status, payment_reference, payment_submitted_at, verified_by, verified_at, created_at, semester_id, academic_period_id, fee_schedule_id, identity_enforced) FROM stdin;
1	12	Demo: Classroom tuition	Sample class tuition for the demo period.	1250.00	2026-12-04	due		\N	\N	\N	2026-11-23 19:00:00+00	\N	1	1	t
2	13	Demo: Classroom tuition	Sample class tuition for the demo period.	1250.00	2026-12-04	verification_pending	SCHOOL-DEMO-1-13	2026-11-28 04:00:00+00	\N	\N	2026-11-23 19:00:00+00	\N	1	1	t
3	14	Demo: Classroom tuition	Sample class tuition for the demo period.	1250.00	2026-12-04	paid	SCHOOL-DEMO-1-14	2026-11-28 04:00:00+00	1	2026-11-29 08:00:00+00	2026-11-23 19:00:00+00	\N	1	1	t
4	15	Demo: Classroom tuition	Sample class tuition for the demo period.	1250.00	2026-12-04	due		\N	\N	\N	2026-11-23 19:00:00+00	\N	1	1	t
5	16	Demo: Classroom tuition	Sample class tuition for the demo period.	1250.00	2026-12-04	verification_pending	SCHOOL-DEMO-2-16	2026-11-28 04:00:00+00	\N	\N	2026-11-23 19:00:00+00	\N	1	2	t
6	17	Demo: Classroom tuition	Sample class tuition for the demo period.	1250.00	2026-12-04	paid	SCHOOL-DEMO-2-17	2026-11-28 04:00:00+00	1	2026-11-29 08:00:00+00	2026-11-23 19:00:00+00	\N	1	2	t
7	18	Demo: Classroom tuition	Sample class tuition for the demo period.	1250.00	2026-12-04	due		\N	\N	\N	2026-11-23 19:00:00+00	\N	1	2	t
8	19	Demo: Classroom tuition	Sample class tuition for the demo period.	1250.00	2026-12-04	verification_pending	SCHOOL-DEMO-2-19	2026-11-28 04:00:00+00	\N	\N	2026-11-23 19:00:00+00	\N	1	2	t
9	12	Demo: Learning materials	Sample workbooks and classroom supplies.	350.00	2026-12-11	verification_pending	SCHOOL-DEMO-3-12	2026-11-28 04:00:00+00	\N	\N	2026-11-23 19:00:00+00	\N	1	3	t
10	13	Demo: Learning materials	Sample workbooks and classroom supplies.	350.00	2026-12-11	paid	SCHOOL-DEMO-3-13	2026-11-28 04:00:00+00	1	2026-11-29 08:00:00+00	2026-11-23 19:00:00+00	\N	1	3	t
11	14	Demo: Learning materials	Sample workbooks and classroom supplies.	350.00	2026-12-11	due		\N	\N	\N	2026-11-23 19:00:00+00	\N	1	3	t
12	15	Demo: Learning materials	Sample workbooks and classroom supplies.	350.00	2026-12-11	verification_pending	SCHOOL-DEMO-3-15	2026-11-28 04:00:00+00	\N	\N	2026-11-23 19:00:00+00	\N	1	3	t
13	16	Demo: Learning materials	Sample workbooks and classroom supplies.	350.00	2026-12-11	paid	SCHOOL-DEMO-4-16	2026-11-28 04:00:00+00	1	2026-11-29 08:00:00+00	2026-11-23 19:00:00+00	\N	1	4	t
14	17	Demo: Learning materials	Sample workbooks and classroom supplies.	350.00	2026-12-11	due		\N	\N	\N	2026-11-23 19:00:00+00	\N	1	4	t
15	18	Demo: Learning materials	Sample workbooks and classroom supplies.	350.00	2026-12-11	verification_pending	SCHOOL-DEMO-4-18	2026-11-28 04:00:00+00	\N	\N	2026-11-23 19:00:00+00	\N	1	4	t
16	19	Demo: Learning materials	Sample workbooks and classroom supplies.	350.00	2026-12-11	paid	SCHOOL-DEMO-4-19	2026-11-28 04:00:00+00	1	2026-11-29 08:00:00+00	2026-11-23 19:00:00+00	\N	1	4	t
17	12	Demo: Activity fee	Sample contribution for class activities.	250.00	2026-12-16	paid	SCHOOL-DEMO-5-12	2026-11-28 04:00:00+00	1	2026-11-29 08:00:00+00	2026-11-23 19:00:00+00	\N	1	5	t
18	13	Demo: Activity fee	Sample contribution for class activities.	250.00	2026-12-16	due		\N	\N	\N	2026-11-23 19:00:00+00	\N	1	5	t
19	14	Demo: Activity fee	Sample contribution for class activities.	250.00	2026-12-16	verification_pending	SCHOOL-DEMO-5-14	2026-11-28 04:00:00+00	\N	\N	2026-11-23 19:00:00+00	\N	1	5	t
20	15	Demo: Activity fee	Sample contribution for class activities.	250.00	2026-12-16	paid	SCHOOL-DEMO-5-15	2026-11-28 04:00:00+00	1	2026-11-29 08:00:00+00	2026-11-23 19:00:00+00	\N	1	5	t
21	16	Demo: Activity fee	Sample contribution for class activities.	250.00	2026-12-16	due		\N	\N	\N	2026-11-23 19:00:00+00	\N	1	6	t
22	17	Demo: Activity fee	Sample contribution for class activities.	250.00	2026-12-16	verification_pending	SCHOOL-DEMO-6-17	2026-11-28 04:00:00+00	\N	\N	2026-11-23 19:00:00+00	\N	1	6	t
23	18	Demo: Activity fee	Sample contribution for class activities.	250.00	2026-12-16	paid	SCHOOL-DEMO-6-18	2026-11-28 04:00:00+00	1	2026-11-29 08:00:00+00	2026-11-23 19:00:00+00	\N	1	6	t
24	19	Demo: Activity fee	Sample contribution for class activities.	250.00	2026-12-16	due		\N	\N	\N	2026-11-23 19:00:00+00	\N	1	6	t
\.


--
-- Data for Name: fee_payment_submissions; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.fee_payment_submissions (id, invoice_id, reference, amount, status, submitted_at, reviewed_at, reviewed_by, review_note, legacy) FROM stdin;
1	2	SCHOOL-DEMO-1-13	1250.00	pending	2026-11-28 04:00:00+00	\N	\N		f
2	3	SCHOOL-DEMO-1-14	1250.00	verified	2026-11-28 04:00:00+00	2026-11-29 08:00:00+00	1	Demo transfer verified.	f
3	5	SCHOOL-DEMO-2-16	1250.00	pending	2026-11-28 04:00:00+00	\N	\N		f
4	6	SCHOOL-DEMO-2-17	1250.00	verified	2026-11-28 04:00:00+00	2026-11-29 08:00:00+00	1	Demo transfer verified.	f
5	8	SCHOOL-DEMO-2-19	1250.00	pending	2026-11-28 04:00:00+00	\N	\N		f
6	9	SCHOOL-DEMO-3-12	350.00	pending	2026-11-28 04:00:00+00	\N	\N		f
7	10	SCHOOL-DEMO-3-13	350.00	verified	2026-11-28 04:00:00+00	2026-11-29 08:00:00+00	1	Demo transfer verified.	f
8	12	SCHOOL-DEMO-3-15	350.00	pending	2026-11-28 04:00:00+00	\N	\N		f
9	13	SCHOOL-DEMO-4-16	350.00	verified	2026-11-28 04:00:00+00	2026-11-29 08:00:00+00	1	Demo transfer verified.	f
10	15	SCHOOL-DEMO-4-18	350.00	pending	2026-11-28 04:00:00+00	\N	\N		f
11	16	SCHOOL-DEMO-4-19	350.00	verified	2026-11-28 04:00:00+00	2026-11-29 08:00:00+00	1	Demo transfer verified.	f
12	17	SCHOOL-DEMO-5-12	250.00	verified	2026-11-28 04:00:00+00	2026-11-29 08:00:00+00	1	Demo transfer verified.	f
13	19	SCHOOL-DEMO-5-14	250.00	pending	2026-11-28 04:00:00+00	\N	\N		f
14	20	SCHOOL-DEMO-5-15	250.00	verified	2026-11-28 04:00:00+00	2026-11-29 08:00:00+00	1	Demo transfer verified.	f
15	22	SCHOOL-DEMO-6-17	250.00	pending	2026-11-28 04:00:00+00	\N	\N		f
16	23	SCHOOL-DEMO-6-18	250.00	verified	2026-11-28 04:00:00+00	2026-11-29 08:00:00+00	1	Demo transfer verified.	f
17	18	SCHOOL-DEMO-REJECTED-18	250.00	rejected	2026-11-27 06:00:00+00	2026-11-28 03:00:00+00	1	Demo transfer could not be confirmed. Submit a new reference.	f
18	14	SCHOOL-DEMO-REJECTED-14	350.00	rejected	2026-11-27 06:00:00+00	2026-11-28 03:00:00+00	1	Demo transfer could not be confirmed. Submit a new reference.	f
\.


--
-- Data for Name: fee_schedules; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.fee_schedules (id, academic_period_id, class_id, title, description, amount, enrollment_date, due_date, created_by, created_at) FROM stdin;
1	1	5	Demo: Classroom tuition	Sample class tuition for the demo period.	1250.00	2026-11-24	2026-12-04	1	2026-11-24 02:00:00+00
2	1	6	Demo: Classroom tuition	Sample class tuition for the demo period.	1250.00	2026-11-24	2026-12-04	1	2026-11-24 02:00:00+00
3	1	5	Demo: Learning materials	Sample workbooks and classroom supplies.	350.00	2026-11-24	2026-12-11	1	2026-11-24 02:00:00+00
4	1	6	Demo: Learning materials	Sample workbooks and classroom supplies.	350.00	2026-11-24	2026-12-11	1	2026-11-24 02:00:00+00
5	1	5	Demo: Activity fee	Sample contribution for class activities.	250.00	2026-11-24	2026-12-16	1	2026-11-24 02:00:00+00
6	1	6	Demo: Activity fee	Sample contribution for class activities.	250.00	2026-11-24	2026-12-16	1	2026-11-24 02:00:00+00
\.


--
-- Data for Name: grades; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.grades (id, class_id, student_id, assignment_name, score, max_score, graded_at) FROM stdin;
1	1	5	Quiz 1: Derivatives	95.00	100.00	2026-12-05 16:31:40.569498+00
2	1	6	Quiz 1: Derivatives	82.50	100.00	2026-12-05 16:31:40.569498+00
3	1	7	Quiz 1: Derivatives	88.00	100.00	2026-12-05 16:31:40.569498+00
4	1	9	Quiz 1: Derivatives	91.00	100.00	2026-12-05 16:31:40.569498+00
5	1	5	Midterm Exam	94.00	100.00	2026-12-05 16:31:40.569498+00
6	1	6	Midterm Exam	79.00	100.00	2026-12-05 16:31:40.569498+00
7	1	7	Midterm Exam	86.50	100.00	2026-12-05 16:31:40.569498+00
8	1	9	Midterm Exam	93.00	100.00	2026-12-05 16:31:40.569498+00
9	2	5	Lab Report: Mechanics	98.00	100.00	2026-12-05 16:31:40.569498+00
10	2	7	Lab Report: Mechanics	90.00	100.00	2026-12-05 16:31:40.569498+00
11	2	8	Lab Report: Mechanics	85.00	100.00	2026-12-05 16:31:40.569498+00
12	3	6	Essay: Shakespeare Themes	89.00	100.00	2026-12-05 16:31:40.569498+00
13	3	7	Essay: Shakespeare Themes	94.00	100.00	2026-12-05 16:31:40.569498+00
14	3	8	Essay: Shakespeare Themes	82.00	100.00	2026-12-05 16:31:40.569498+00
15	3	9	Essay: Shakespeare Themes	96.00	100.00	2026-12-05 16:31:40.569498+00
\.


--
-- Data for Name: leave_requests; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.leave_requests (id, user_id, starts_on, ends_on, reason, status, reviewed_by, reviewed_at, created_at) FROM stdin;
1	13	2026-11-26	2026-11-26	Demo: participation in the interschool reading event	approved	1	2026-11-24 08:00:00+00	2026-11-24 03:00:00+00
2	11	2026-12-08	2026-12-08	Demo: request to attend a teacher training session	pending	\N	\N	2026-12-05 03:00:00+00
3	18	2026-12-02	2026-12-02	Demo: request for personal leave during an assessment	rejected	1	2026-11-30 08:00:00+00	2026-11-30 03:00:00+00
\.


--
-- Data for Name: password_reset_otps; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.password_reset_otps (id, user_id, otp_hash, expires_at, used, created_at, attempts) FROM stdin;
\.


--
-- Data for Name: schema_migrations; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.schema_migrations (version, checksum, applied_at) FROM stdin;
000_base.sql	e0ea6472c8800dbe1ade394a029aada62dd4fe7f0132f54053a35c611dc7689e	2026-12-05 20:39:58.526746+00
010_core.sql	a1a54bdbad8042b30a2aa1e79106eddf866f59db667caf54db427c439e009e73	2026-12-05 20:39:58.526746+00
011_legacy_catalog.sql	9c6721e7c34cc07f75aef0865ec46de74f5bae5fa7f66398398a50d7b8b7f689	2026-12-05 20:39:58.526746+00
012_optional_subject.sql	2cd40e9ad34bfd5a3c328292bb59a2ef248858d9b8a1f9ba04dc29e3145128e4	2026-12-05 20:39:58.526746+00
020_auth.sql	8771472e5b2dc686332ac9de3182785490ffa4272b2dd6eba515497852e845ab	2026-12-05 20:39:58.526746+00
021_public_student_approval.sql	17e9c6f2c58e73fa1b547c5a397dcdec1f2e95f9af3b97736d294a186eede388	2026-12-05 20:39:58.526746+00
030_assessment_fees.sql	43777d262ef4d1a626029b31223304d7e625a6ac4281dc7ce5b4e6b5311b34ff	2026-12-05 20:39:58.526746+00
040_operations.sql	d143465066b999b780d478b850a310dd2868013850df81ff78baebc06a5e4f0f	2026-12-05 20:39:58.526746+00
050_class_announcements.sql	e0c703b7e5eef803a833c13a621cdda66f535b6d29132ce280d19f922a27531a	2026-12-05 20:39:58.526746+00
\.


--
-- Data for Name: semesters; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.semesters (id, year_no, term_no, name, is_active) FROM stdin;
1	1	1	Class 1	t
2	1	2	Class 2	f
3	2	1	Class 3	f
4	2	2	Class 4	f
5	3	1	Class 5	f
6	3	2	Class 6	f
7	4	1	Class 7	f
8	4	2	Class 8	f
17	5	1	Class 9	f
18	5	2	Class 10	f
\.


--
-- Data for Name: student_semesters; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.student_semesters (student_id, semester_id, updated_at, academic_group, roll_number, section, optional_subject) FROM stdin;
\.


--
-- Data for Name: teacher_attendance; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.teacher_attendance (teacher_id, date, status, marked_by, updated_at) FROM stdin;
10	2026-12-01	present	1	2026-12-01 03:15:00+00
10	2026-11-30	present	1	2026-11-30 03:15:00+00
10	2026-11-25	present	1	2026-11-25 03:15:00+00
11	2026-12-02	present	1	2026-12-02 03:15:00+00
10	2026-12-03	present	1	2026-12-03 03:15:00+00
10	2026-11-26	excused	1	2026-11-26 03:15:00+00
11	2026-11-29	present	1	2026-11-29 03:15:00+00
10	2026-11-29	absent	1	2026-11-29 03:15:00+00
11	2026-11-25	excused	1	2026-11-25 03:15:00+00
11	2026-12-03	present	1	2026-12-03 03:15:00+00
10	2026-12-06	present	1	2026-12-05 20:43:31.344283+00
11	2026-11-24	present	1	2026-11-24 03:15:00+00
10	2026-12-02	late	1	2026-12-02 03:15:00+00
10	2026-11-23	late	1	2026-11-23 03:15:00+00
10	2026-11-24	present	1	2026-11-24 03:15:00+00
11	2026-11-30	present	1	2026-11-30 03:15:00+00
11	2026-11-26	present	1	2026-11-26 03:15:00+00
11	2026-12-01	late	1	2026-12-01 03:15:00+00
11	2026-12-06	present	1	2026-12-05 20:43:31.344283+00
11	2026-11-23	present	1	2026-11-23 03:15:00+00
\.


--
-- Data for Name: timetable_entries; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.timetable_entries (id, class_id, subject_id, teacher_id, room, weekday, start_minute, end_minute, archived_at) FROM stdin;
1	5	171	10	Demo Room 5A	0	560	600	\N
2	5	172	10	Demo Room 5A	0	610	650	\N
3	5	174	10	Demo Room 5A	0	510	550	\N
4	5	178	10	Demo Room 5A	0	660	700	\N
5	6	173	11	Demo Room 6A	0	510	550	\N
6	6	175	11	Demo Room 6A	0	610	650	\N
7	6	176	11	Demo Room 6A	0	660	700	\N
8	6	177	11	Demo Room 6A	0	560	600	\N
9	5	171	10	Demo Room 5A	1	610	650	\N
10	5	172	10	Demo Room 5A	1	660	700	\N
11	5	174	10	Demo Room 5A	1	560	600	\N
12	5	178	10	Demo Room 5A	1	510	550	\N
13	6	173	11	Demo Room 6A	1	560	600	\N
14	6	175	11	Demo Room 6A	1	660	700	\N
15	6	176	11	Demo Room 6A	1	510	550	\N
16	6	177	11	Demo Room 6A	1	610	650	\N
17	5	171	10	Demo Room 5A	2	660	700	\N
18	5	172	10	Demo Room 5A	2	510	550	\N
19	5	174	10	Demo Room 5A	2	610	650	\N
20	5	178	10	Demo Room 5A	2	560	600	\N
21	6	173	11	Demo Room 6A	2	610	650	\N
22	6	175	11	Demo Room 6A	2	510	550	\N
23	6	176	11	Demo Room 6A	2	560	600	\N
24	6	177	11	Demo Room 6A	2	660	700	\N
25	5	171	10	Demo Room 5A	3	510	550	\N
26	5	172	10	Demo Room 5A	3	560	600	\N
27	5	174	10	Demo Room 5A	3	660	700	\N
28	5	178	10	Demo Room 5A	3	610	650	\N
29	6	173	11	Demo Room 6A	3	660	700	\N
30	6	175	11	Demo Room 6A	3	560	600	\N
31	6	176	11	Demo Room 6A	3	610	650	\N
32	6	177	11	Demo Room 6A	3	510	550	\N
33	5	171	10	Demo Room 5A	4	560	600	\N
34	5	172	10	Demo Room 5A	4	610	650	\N
35	5	174	10	Demo Room 5A	4	510	550	\N
36	5	178	10	Demo Room 5A	4	660	700	\N
37	6	173	11	Demo Room 6A	4	510	550	\N
38	6	175	11	Demo Room 6A	4	610	650	\N
39	6	176	11	Demo Room 6A	4	660	700	\N
40	6	177	11	Demo Room 6A	4	560	600	\N
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.users (id, name, email, password_hash, role, phone, avatar_url, created_at, updated_at, archived_at, date_of_birth, gender, father_name, mother_name, guardian_phone, address, is_active, teacher_requested_at, google_subject, student_requested_at) FROM stdin;
2	Prof. Sarah Smith	sarah.smith@school.com	!	teacher	+1 (555) 010-0002	\N	2026-12-05 16:31:40.554651+00	2026-12-05 16:31:40.554651+00	2026-12-05 20:39:58.526746+00	\N						f	\N	\N	\N
3	Dr. Marcus Chen	marcus.chen@school.com	!	teacher	+1 (555) 010-0003	\N	2026-12-05 16:31:40.554651+00	2026-12-05 16:31:40.554651+00	2026-12-05 20:39:58.526746+00	\N						f	\N	\N	\N
4	Ms. Emily Blunt	emily.blunt@school.com	!	teacher	+1 (555) 010-0004	\N	2026-12-05 16:31:40.554651+00	2026-12-05 16:31:40.554651+00	2026-12-05 20:39:58.526746+00	\N						f	\N	\N	\N
5	Alex Morgan	alex.morgan@school.com	!	student	+1 (555) 010-0005	\N	2026-12-05 16:31:40.554651+00	2026-12-05 16:31:40.554651+00	2026-12-05 20:39:58.526746+00	\N						f	\N	\N	\N
6	Liam Wilson	liam.wilson@school.com	!	student	+1 (555) 010-0006	\N	2026-12-05 16:31:40.554651+00	2026-12-05 16:31:40.554651+00	2026-12-05 20:39:58.526746+00	\N						f	\N	\N	\N
7	Sophia Rodriguez	sophia.rodriguez@school.com	!	student	+1 (555) 010-0007	\N	2026-12-05 16:31:40.554651+00	2026-12-05 16:31:40.554651+00	2026-12-05 20:39:58.526746+00	\N						f	\N	\N	\N
8	Ethan Hunt	ethan.hunt@school.com	!	student	+1 (555) 010-0008	\N	2026-12-05 16:31:40.554651+00	2026-12-05 16:31:40.554651+00	2026-12-05 20:39:58.526746+00	\N						f	\N	\N	\N
9	Maya Patel	maya.patel@school.com	!	student	+1 (555) 010-0009	\N	2026-12-05 16:31:40.554651+00	2026-12-05 16:31:40.554651+00	2026-12-05 20:39:58.526746+00	\N						f	\N	\N	\N
1	Dr. Eleanor Vance	admin@school.com	$2a$12$xEuK6jw0StOc2C6GDy.fbOkvq8.t8IisXp3FdNh5NwJYK2TMlHO5e	admin	+1 (555) 010-0001	\N	2026-12-05 16:31:40.554651+00	2026-12-05 20:39:59.279677+00	\N	\N						t	\N	\N	\N
10	Farhana Karim (Demo)	teacher.5a@school-demo.example.test	$2a$12$oKorcV1lgQKR1frZmUQv1ePr6Whd9KlQS8DEJriSBUYAZRR4mYUA.	teacher	\N	\N	2026-12-05 20:43:31.344283+00	2026-12-05 20:43:31.344283+00	\N	\N						t	\N	\N	\N
11	Imran Chowdhury (Demo)	teacher.6a@school-demo.example.test	$2a$12$oKorcV1lgQKR1frZmUQv1ePr6Whd9KlQS8DEJriSBUYAZRR4mYUA.	teacher	\N	\N	2026-12-05 20:43:31.344283+00	2026-12-05 20:43:31.344283+00	\N	\N						t	\N	\N	\N
12	Nila Rahman (Demo)	student.5a.1@school-demo.example.test	$2a$12$oKorcV1lgQKR1frZmUQv1ePr6Whd9KlQS8DEJriSBUYAZRR4mYUA.	student	\N	\N	2026-12-05 20:43:31.344283+00	2026-12-05 20:43:31.344283+00	\N	2016-11-06	Female	Demo parent 1	Demo guardian 1	+1 202-555-0101	Demo Campus, Sample Road	t	\N	\N	\N
13	Hasan Ahmed (Demo)	student.5a.2@school-demo.example.test	$2a$12$oKorcV1lgQKR1frZmUQv1ePr6Whd9KlQS8DEJriSBUYAZRR4mYUA.	student	\N	\N	2026-12-05 20:43:31.344283+00	2026-12-05 20:43:31.344283+00	\N	2016-10-06	Male	Demo parent 2	Demo guardian 2	+1 202-555-0102	Demo Campus, Sample Road	t	\N	\N	\N
14	Sara Jahan (Demo)	student.5a.3@school-demo.example.test	$2a$12$oKorcV1lgQKR1frZmUQv1ePr6Whd9KlQS8DEJriSBUYAZRR4mYUA.	student	\N	\N	2026-12-05 20:43:31.344283+00	2026-12-05 20:43:31.344283+00	\N	2016-09-06	Female	Demo parent 3	Demo guardian 3	+1 202-555-0103	Demo Campus, Sample Road	t	\N	\N	\N
15	Rafi Hossain (Demo)	student.5a.4@school-demo.example.test	$2a$12$oKorcV1lgQKR1frZmUQv1ePr6Whd9KlQS8DEJriSBUYAZRR4mYUA.	student	\N	\N	2026-12-05 20:43:31.344283+00	2026-12-05 20:43:31.344283+00	\N	2016-08-06	Male	Demo parent 4	Demo guardian 4	+1 202-555-0104	Demo Campus, Sample Road	t	\N	\N	\N
16	Maya Islam (Demo)	student.6a.1@school-demo.example.test	$2a$12$oKorcV1lgQKR1frZmUQv1ePr6Whd9KlQS8DEJriSBUYAZRR4mYUA.	student	\N	\N	2026-12-05 20:43:31.344283+00	2026-12-05 20:43:31.344283+00	\N	2015-07-06	Female	Demo parent 5	Demo guardian 5	+1 202-555-0105	Demo Campus, Sample Road	t	\N	\N	\N
17	Arif Khan (Demo)	student.6a.2@school-demo.example.test	$2a$12$oKorcV1lgQKR1frZmUQv1ePr6Whd9KlQS8DEJriSBUYAZRR4mYUA.	student	\N	\N	2026-12-05 20:43:31.344283+00	2026-12-05 20:43:31.344283+00	\N	2015-06-06	Male	Demo parent 6	Demo guardian 6	+1 202-555-0106	Demo Campus, Sample Road	t	\N	\N	\N
18	Rina Das (Demo)	student.6a.3@school-demo.example.test	$2a$12$oKorcV1lgQKR1frZmUQv1ePr6Whd9KlQS8DEJriSBUYAZRR4mYUA.	student	\N	\N	2026-12-05 20:43:31.344283+00	2026-12-05 20:43:31.344283+00	\N	2015-05-06	Female	Demo parent 7	Demo guardian 7	+1 202-555-0107	Demo Campus, Sample Road	t	\N	\N	\N
19	Tamal Roy (Demo)	student.6a.4@school-demo.example.test	$2a$12$oKorcV1lgQKR1frZmUQv1ePr6Whd9KlQS8DEJriSBUYAZRR4mYUA.	student	\N	\N	2026-12-05 20:43:31.344283+00	2026-12-05 20:43:31.344283+00	\N	2015-04-06	Male	Demo parent 8	Demo guardian 8	+1 202-555-0108	Demo Campus, Sample Road	t	\N	\N	\N
\.


--
-- Name: academic_periods_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.academic_periods_id_seq', 1, true);


--
-- Name: academic_years_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.academic_years_id_seq', 1, true);


--
-- Name: admissions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.admissions_id_seq', 4, true);


--
-- Name: announcements_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.announcements_id_seq', 7, true);


--
-- Name: attendance_corrections_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.attendance_corrections_id_seq', 2, true);


--
-- Name: attendance_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.attendance_id_seq', 91, true);


--
-- Name: audit_logs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.audit_logs_id_seq', 56, true);


--
-- Name: classes_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.classes_id_seq', 6, true);


--
-- Name: curriculum_courses_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.curriculum_courses_id_seq', 178, true);


--
-- Name: enrollments_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.enrollments_id_seq', 23, true);


--
-- Name: exam_marks_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.exam_marks_id_seq', 104, true);


--
-- Name: exams_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.exams_id_seq', 8, true);


--
-- Name: fee_invoices_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.fee_invoices_id_seq', 24, true);


--
-- Name: fee_payment_submissions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.fee_payment_submissions_id_seq', 18, true);


--
-- Name: fee_schedules_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.fee_schedules_id_seq', 6, true);


--
-- Name: grades_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.grades_id_seq', 15, true);


--
-- Name: leave_requests_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.leave_requests_id_seq', 3, true);


--
-- Name: password_reset_otps_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.password_reset_otps_id_seq', 1, false);


--
-- Name: semesters_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.semesters_id_seq', 48, true);


--
-- Name: timetable_entries_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.timetable_entries_id_seq', 40, true);


--
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.users_id_seq', 19, true);


--
-- Name: academic_periods academic_periods_academic_year_id_term_no_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.academic_periods
    ADD CONSTRAINT academic_periods_academic_year_id_term_no_key UNIQUE (academic_year_id, term_no);


--
-- Name: academic_periods academic_periods_daterange_excl; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.academic_periods
    ADD CONSTRAINT academic_periods_daterange_excl EXCLUDE USING gist (daterange(starts_on, ends_on, '[]'::text) WITH &&);


--
-- Name: academic_periods academic_periods_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.academic_periods
    ADD CONSTRAINT academic_periods_pkey PRIMARY KEY (id);


--
-- Name: academic_years academic_years_daterange_excl; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.academic_years
    ADD CONSTRAINT academic_years_daterange_excl EXCLUDE USING gist (daterange(starts_on, ends_on, '[]'::text) WITH &&);


--
-- Name: academic_years academic_years_name_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.academic_years
    ADD CONSTRAINT academic_years_name_key UNIQUE (name);


--
-- Name: academic_years academic_years_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.academic_years
    ADD CONSTRAINT academic_years_pkey PRIMARY KEY (id);


--
-- Name: admissions admissions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.admissions
    ADD CONSTRAINT admissions_pkey PRIMARY KEY (id);


--
-- Name: admissions admissions_student_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.admissions
    ADD CONSTRAINT admissions_student_id_key UNIQUE (student_id);


--
-- Name: announcement_reads announcement_reads_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.announcement_reads
    ADD CONSTRAINT announcement_reads_pkey PRIMARY KEY (announcement_id, user_id);


--
-- Name: announcements announcements_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_pkey PRIMARY KEY (id);


--
-- Name: attendance attendance_class_id_student_id_date_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT attendance_class_id_student_id_date_key UNIQUE (class_id, student_id, date);


--
-- Name: attendance_corrections attendance_corrections_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.attendance_corrections
    ADD CONSTRAINT attendance_corrections_pkey PRIMARY KEY (id);


--
-- Name: attendance attendance_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT attendance_pkey PRIMARY KEY (id);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: auth_login_attempts auth_login_attempts_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.auth_login_attempts
    ADD CONSTRAINT auth_login_attempts_pkey PRIMARY KEY (user_id);


--
-- Name: auth_refresh_tokens auth_refresh_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.auth_refresh_tokens
    ADD CONSTRAINT auth_refresh_tokens_pkey PRIMARY KEY (token_hash);


--
-- Name: auth_sessions auth_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.auth_sessions
    ADD CONSTRAINT auth_sessions_pkey PRIMARY KEY (id);


--
-- Name: class_subjects class_subjects_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.class_subjects
    ADD CONSTRAINT class_subjects_pkey PRIMARY KEY (class_id, subject_id);


--
-- Name: classes classes_period_identity; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.classes
    ADD CONSTRAINT classes_period_identity UNIQUE (id, academic_period_id);


--
-- Name: classes classes_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.classes
    ADD CONSTRAINT classes_pkey PRIMARY KEY (id);


--
-- Name: curriculum_courses curriculum_courses_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.curriculum_courses
    ADD CONSTRAINT curriculum_courses_pkey PRIMARY KEY (id);


--
-- Name: enrollments enrollment_record_identity; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollment_record_identity UNIQUE (id, class_id, student_id);


--
-- Name: enrollments enrollments_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_pkey PRIMARY KEY (id);


--
-- Name: exam_candidates exam_candidates_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.exam_candidates
    ADD CONSTRAINT exam_candidates_pkey PRIMARY KEY (exam_id, student_id);


--
-- Name: exam_marks exam_marks_exam_id_student_id_subject_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.exam_marks
    ADD CONSTRAINT exam_marks_exam_id_student_id_subject_id_key UNIQUE (exam_id, student_id, subject_id);


--
-- Name: exam_marks exam_marks_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.exam_marks
    ADD CONSTRAINT exam_marks_pkey PRIMARY KEY (id);


--
-- Name: exam_subjects exam_subjects_exam_id_subject_id_max_score_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.exam_subjects
    ADD CONSTRAINT exam_subjects_exam_id_subject_id_max_score_key UNIQUE (exam_id, subject_id, max_score);


--
-- Name: exam_subjects exam_subjects_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.exam_subjects
    ADD CONSTRAINT exam_subjects_pkey PRIMARY KEY (exam_id, subject_id);


--
-- Name: exams exams_id_class_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.exams
    ADD CONSTRAINT exams_id_class_id_key UNIQUE (id, class_id);


--
-- Name: exams exams_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.exams
    ADD CONSTRAINT exams_pkey PRIMARY KEY (id);


--
-- Name: fee_invoices fee_invoices_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.fee_invoices
    ADD CONSTRAINT fee_invoices_pkey PRIMARY KEY (id);


--
-- Name: fee_payment_submissions fee_payment_submissions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.fee_payment_submissions
    ADD CONSTRAINT fee_payment_submissions_pkey PRIMARY KEY (id);


--
-- Name: fee_schedules fee_schedules_id_academic_period_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.fee_schedules
    ADD CONSTRAINT fee_schedules_id_academic_period_id_key UNIQUE (id, academic_period_id);


--
-- Name: fee_schedules fee_schedules_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.fee_schedules
    ADD CONSTRAINT fee_schedules_pkey PRIMARY KEY (id);


--
-- Name: grades grades_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.grades
    ADD CONSTRAINT grades_pkey PRIMARY KEY (id);


--
-- Name: leave_requests leave_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.leave_requests
    ADD CONSTRAINT leave_requests_pkey PRIMARY KEY (id);


--
-- Name: password_reset_otps password_reset_otps_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.password_reset_otps
    ADD CONSTRAINT password_reset_otps_pkey PRIMARY KEY (id);


--
-- Name: schema_migrations schema_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.schema_migrations
    ADD CONSTRAINT schema_migrations_pkey PRIMARY KEY (version);


--
-- Name: semesters semesters_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.semesters
    ADD CONSTRAINT semesters_pkey PRIMARY KEY (id);


--
-- Name: semesters semesters_year_no_term_no_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.semesters
    ADD CONSTRAINT semesters_year_no_term_no_key UNIQUE (year_no, term_no);


--
-- Name: student_semesters student_semesters_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.student_semesters
    ADD CONSTRAINT student_semesters_pkey PRIMARY KEY (student_id);


--
-- Name: teacher_attendance teacher_attendance_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.teacher_attendance
    ADD CONSTRAINT teacher_attendance_pkey PRIMARY KEY (teacher_id, date);


--
-- Name: timetable_entries timetable_entries_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.timetable_entries
    ADD CONSTRAINT timetable_entries_pkey PRIMARY KEY (id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: academic_periods_single_active; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX academic_periods_single_active ON public.academic_periods USING btree (status) WHERE ((status)::text = 'active'::text);


--
-- Name: active_period_class_name_section; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX active_period_class_name_section ON public.classes USING btree (academic_period_id, lower(btrim((name)::text)), lower(btrim((section)::text))) WHERE (archived_at IS NULL);


--
-- Name: admissions_open_email_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX admissions_open_email_idx ON public.admissions USING btree (lower((email)::text)) WHERE (status = ANY (ARRAY['pending'::text, 'approved'::text]));


--
-- Name: announcements_active_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX announcements_active_idx ON public.announcements USING btree (created_at DESC, id DESC) WHERE (archived_at IS NULL);


--
-- Name: attendance_class_date; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX attendance_class_date ON public.attendance USING btree (class_id, date);


--
-- Name: attendance_student_date; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX attendance_student_date ON public.attendance USING btree (student_id, date DESC);


--
-- Name: auth_refresh_tokens_session_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX auth_refresh_tokens_session_idx ON public.auth_refresh_tokens USING btree (session_id);


--
-- Name: auth_sessions_expires_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX auth_sessions_expires_idx ON public.auth_sessions USING btree (expires_at);


--
-- Name: auth_sessions_user_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX auth_sessions_user_idx ON public.auth_sessions USING btree (user_id);


--
-- Name: class_subjects_subject; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX class_subjects_subject ON public.class_subjects USING btree (subject_id);


--
-- Name: classes_teacher; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX classes_teacher ON public.classes USING btree (teacher_id);


--
-- Name: corrections_open_attendance_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX corrections_open_attendance_idx ON public.attendance_corrections USING btree (attendance_id) WHERE (status = 'pending'::text);


--
-- Name: corrections_requester_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX corrections_requester_idx ON public.attendance_corrections USING btree (requested_by, created_at DESC);


--
-- Name: curriculum_course_level_code; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX curriculum_course_level_code ON public.curriculum_courses USING btree (semester_id, lower(btrim((course_code)::text))) WHERE (archived_at IS NULL);


--
-- Name: enrollments_class_dates; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX enrollments_class_dates ON public.enrollments USING btree (class_id, starts_on, ends_on);


--
-- Name: enrollments_open_membership; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX enrollments_open_membership ON public.enrollments USING btree (class_id, student_id) WHERE (ends_on IS NULL);


--
-- Name: enrollments_optional_subject; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX enrollments_optional_subject ON public.enrollments USING btree (optional_subject_id) WHERE (optional_subject_id IS NOT NULL);


--
-- Name: enrollments_student_dates; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX enrollments_student_dates ON public.enrollments USING btree (student_id, starts_on, ends_on);


--
-- Name: exam_candidates_student_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX exam_candidates_student_idx ON public.exam_candidates USING btree (student_id, exam_id);


--
-- Name: exams_class_period_name_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX exams_class_period_name_key ON public.exams USING btree (class_id, academic_period_id, lower(btrim((name)::text)));


--
-- Name: exams_period_date_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX exams_period_date_idx ON public.exams USING btree (academic_period_id, exam_date DESC);


--
-- Name: fee_invoices_period_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX fee_invoices_period_idx ON public.fee_invoices USING btree (academic_period_id, id);


--
-- Name: fee_invoices_schedule_student_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX fee_invoices_schedule_student_key ON public.fee_invoices USING btree (fee_schedule_id, student_id) WHERE (fee_schedule_id IS NOT NULL);


--
-- Name: fee_invoices_student_period_title_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX fee_invoices_student_period_title_key ON public.fee_invoices USING btree (student_id, COALESCE(academic_period_id, 0), COALESCE(semester_id, 0), lower(btrim((title)::text))) WHERE identity_enforced;


--
-- Name: fee_payment_submissions_history_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX fee_payment_submissions_history_idx ON public.fee_payment_submissions USING btree (invoice_id, submitted_at DESC, id DESC);


--
-- Name: fee_payment_submissions_legacy_reference_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX fee_payment_submissions_legacy_reference_idx ON public.fee_payment_submissions USING btree (lower(btrim((reference)::text))) WHERE ((status = ANY (ARRAY['pending'::text, 'verified'::text])) AND legacy);


--
-- Name: fee_payment_submissions_open_invoice_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX fee_payment_submissions_open_invoice_key ON public.fee_payment_submissions USING btree (invoice_id) WHERE (status = ANY (ARRAY['pending'::text, 'verified'::text]));


--
-- Name: fee_payment_submissions_open_reference_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX fee_payment_submissions_open_reference_key ON public.fee_payment_submissions USING btree (lower(btrim((reference)::text))) WHERE ((status = ANY (ARRAY['pending'::text, 'verified'::text])) AND (NOT legacy));


--
-- Name: fee_schedules_period_class_title_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX fee_schedules_period_class_title_key ON public.fee_schedules USING btree (academic_period_id, COALESCE(class_id, 0), lower(btrim((title)::text)));


--
-- Name: grades_class; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX grades_class ON public.grades USING btree (class_id);


--
-- Name: grades_student; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX grades_student ON public.grades USING btree (student_id, graded_at DESC);


--
-- Name: idx_fee_invoices_student; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_fee_invoices_student ON public.fee_invoices USING btree (student_id, created_at DESC);


--
-- Name: idx_password_reset_otps_user_hash; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_password_reset_otps_user_hash ON public.password_reset_otps USING btree (user_id, otp_hash);


--
-- Name: leave_requests_user_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX leave_requests_user_idx ON public.leave_requests USING btree (user_id, starts_on, ends_on) WHERE (status <> 'rejected'::text);


--
-- Name: teacher_attendance_date_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX teacher_attendance_date_idx ON public.teacher_attendance USING btree (date, teacher_id);


--
-- Name: timetable_entries_class_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX timetable_entries_class_idx ON public.timetable_entries USING btree (class_id, weekday, start_minute) WHERE (archived_at IS NULL);


--
-- Name: timetable_entries_room_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX timetable_entries_room_idx ON public.timetable_entries USING btree (lower(room), weekday) WHERE (archived_at IS NULL);


--
-- Name: timetable_entries_teacher_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX timetable_entries_teacher_idx ON public.timetable_entries USING btree (teacher_id, weekday) WHERE (archived_at IS NULL);


--
-- Name: users_email_normalized_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX users_email_normalized_key ON public.users USING btree (lower(btrim((email)::text)));


--
-- Name: users_google_subject_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX users_google_subject_idx ON public.users USING btree (google_subject) WHERE (google_subject IS NOT NULL);


--
-- Name: academic_periods academic_periods_academic_year_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.academic_periods
    ADD CONSTRAINT academic_periods_academic_year_id_fkey FOREIGN KEY (academic_year_id) REFERENCES public.academic_years(id) ON DELETE RESTRICT;


--
-- Name: admissions admissions_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.admissions
    ADD CONSTRAINT admissions_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id);


--
-- Name: announcement_reads announcement_reads_announcement_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.announcement_reads
    ADD CONSTRAINT announcement_reads_announcement_id_fkey FOREIGN KEY (announcement_id) REFERENCES public.announcements(id);


--
-- Name: announcement_reads announcement_reads_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.announcement_reads
    ADD CONSTRAINT announcement_reads_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: announcements announcements_author_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: announcements announcements_class_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id) ON DELETE RESTRICT;


--
-- Name: attendance attendance_class_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT attendance_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id) ON DELETE RESTRICT;


--
-- Name: attendance_corrections attendance_corrections_attendance_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.attendance_corrections
    ADD CONSTRAINT attendance_corrections_attendance_id_fkey FOREIGN KEY (attendance_id) REFERENCES public.attendance(id);


--
-- Name: attendance_corrections attendance_corrections_requested_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.attendance_corrections
    ADD CONSTRAINT attendance_corrections_requested_by_fkey FOREIGN KEY (requested_by) REFERENCES public.users(id);


--
-- Name: attendance_corrections attendance_corrections_reviewed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.attendance_corrections
    ADD CONSTRAINT attendance_corrections_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.users(id);


--
-- Name: attendance attendance_enrollment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT attendance_enrollment_id_fkey FOREIGN KEY (enrollment_id) REFERENCES public.enrollments(id) ON DELETE RESTRICT;


--
-- Name: attendance attendance_enrollment_identity; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT attendance_enrollment_identity FOREIGN KEY (enrollment_id, class_id, student_id) REFERENCES public.enrollments(id, class_id, student_id) ON DELETE RESTRICT;


--
-- Name: attendance attendance_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT attendance_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: audit_logs audit_logs_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: auth_login_attempts auth_login_attempts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.auth_login_attempts
    ADD CONSTRAINT auth_login_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: auth_refresh_tokens auth_refresh_tokens_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.auth_refresh_tokens
    ADD CONSTRAINT auth_refresh_tokens_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.auth_sessions(id) ON DELETE CASCADE;


--
-- Name: auth_sessions auth_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.auth_sessions
    ADD CONSTRAINT auth_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: class_subjects class_subjects_class_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.class_subjects
    ADD CONSTRAINT class_subjects_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id) ON DELETE RESTRICT;


--
-- Name: class_subjects class_subjects_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.class_subjects
    ADD CONSTRAINT class_subjects_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.curriculum_courses(id) ON DELETE RESTRICT;


--
-- Name: classes classes_academic_period_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.classes
    ADD CONSTRAINT classes_academic_period_id_fkey FOREIGN KEY (academic_period_id) REFERENCES public.academic_periods(id) ON DELETE RESTRICT;


--
-- Name: classes classes_curriculum_level_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.classes
    ADD CONSTRAINT classes_curriculum_level_id_fkey FOREIGN KEY (curriculum_level_id) REFERENCES public.semesters(id) ON DELETE RESTRICT;


--
-- Name: classes classes_teacher_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.classes
    ADD CONSTRAINT classes_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: curriculum_courses curriculum_courses_semester_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.curriculum_courses
    ADD CONSTRAINT curriculum_courses_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE RESTRICT;


--
-- Name: enrollments enrollments_class_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id) ON DELETE RESTRICT;


--
-- Name: enrollments enrollments_optional_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_optional_subject_id_fkey FOREIGN KEY (optional_subject_id) REFERENCES public.curriculum_courses(id) ON DELETE RESTRICT;


--
-- Name: enrollments enrollments_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: exam_candidates exam_candidates_enrollment_id_class_id_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.exam_candidates
    ADD CONSTRAINT exam_candidates_enrollment_id_class_id_student_id_fkey FOREIGN KEY (enrollment_id, class_id, student_id) REFERENCES public.enrollments(id, class_id, student_id) ON DELETE RESTRICT;


--
-- Name: exam_candidates exam_candidates_exam_id_class_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.exam_candidates
    ADD CONSTRAINT exam_candidates_exam_id_class_id_fkey FOREIGN KEY (exam_id, class_id) REFERENCES public.exams(id, class_id) ON DELETE RESTRICT;


--
-- Name: exam_candidates exam_candidates_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.exam_candidates
    ADD CONSTRAINT exam_candidates_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: exam_marks exam_marks_exam_id_subject_id_max_score_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.exam_marks
    ADD CONSTRAINT exam_marks_exam_id_subject_id_max_score_fkey FOREIGN KEY (exam_id, subject_id, max_score) REFERENCES public.exam_subjects(exam_id, subject_id, max_score) ON DELETE RESTRICT;


--
-- Name: exam_marks exam_marks_recorded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.exam_marks
    ADD CONSTRAINT exam_marks_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: exam_marks exam_marks_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.exam_marks
    ADD CONSTRAINT exam_marks_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: exam_subjects exam_subjects_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.exam_subjects
    ADD CONSTRAINT exam_subjects_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE RESTRICT;


--
-- Name: exam_subjects exam_subjects_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.exam_subjects
    ADD CONSTRAINT exam_subjects_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.curriculum_courses(id) ON DELETE RESTRICT;


--
-- Name: exams exams_academic_period_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.exams
    ADD CONSTRAINT exams_academic_period_id_fkey FOREIGN KEY (academic_period_id) REFERENCES public.academic_periods(id) ON DELETE RESTRICT;


--
-- Name: exams exams_class_id_academic_period_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.exams
    ADD CONSTRAINT exams_class_id_academic_period_id_fkey FOREIGN KEY (class_id, academic_period_id) REFERENCES public.classes(id, academic_period_id) ON DELETE RESTRICT;


--
-- Name: exams exams_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.exams
    ADD CONSTRAINT exams_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: fee_invoices fee_invoices_academic_period_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.fee_invoices
    ADD CONSTRAINT fee_invoices_academic_period_id_fkey FOREIGN KEY (academic_period_id) REFERENCES public.academic_periods(id) ON DELETE RESTRICT;


--
-- Name: fee_invoices fee_invoices_schedule_period_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.fee_invoices
    ADD CONSTRAINT fee_invoices_schedule_period_fkey FOREIGN KEY (fee_schedule_id, academic_period_id) REFERENCES public.fee_schedules(id, academic_period_id) ON DELETE RESTRICT;


--
-- Name: fee_invoices fee_invoices_semester_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.fee_invoices
    ADD CONSTRAINT fee_invoices_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE RESTRICT;


--
-- Name: fee_invoices fee_invoices_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.fee_invoices
    ADD CONSTRAINT fee_invoices_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: fee_invoices fee_invoices_verified_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.fee_invoices
    ADD CONSTRAINT fee_invoices_verified_by_fkey FOREIGN KEY (verified_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: fee_payment_submissions fee_payment_submissions_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.fee_payment_submissions
    ADD CONSTRAINT fee_payment_submissions_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES public.fee_invoices(id) ON DELETE RESTRICT;


--
-- Name: fee_payment_submissions fee_payment_submissions_reviewed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.fee_payment_submissions
    ADD CONSTRAINT fee_payment_submissions_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: fee_schedules fee_schedules_academic_period_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.fee_schedules
    ADD CONSTRAINT fee_schedules_academic_period_id_fkey FOREIGN KEY (academic_period_id) REFERENCES public.academic_periods(id) ON DELETE RESTRICT;


--
-- Name: fee_schedules fee_schedules_class_id_academic_period_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.fee_schedules
    ADD CONSTRAINT fee_schedules_class_id_academic_period_id_fkey FOREIGN KEY (class_id, academic_period_id) REFERENCES public.classes(id, academic_period_id) ON DELETE RESTRICT;


--
-- Name: fee_schedules fee_schedules_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.fee_schedules
    ADD CONSTRAINT fee_schedules_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: grades grades_class_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.grades
    ADD CONSTRAINT grades_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id) ON DELETE RESTRICT;


--
-- Name: grades grades_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.grades
    ADD CONSTRAINT grades_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: leave_requests leave_requests_reviewed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.leave_requests
    ADD CONSTRAINT leave_requests_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.users(id);


--
-- Name: leave_requests leave_requests_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.leave_requests
    ADD CONSTRAINT leave_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: password_reset_otps password_reset_otps_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.password_reset_otps
    ADD CONSTRAINT password_reset_otps_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: student_semesters student_semesters_semester_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.student_semesters
    ADD CONSTRAINT student_semesters_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE RESTRICT;


--
-- Name: student_semesters student_semesters_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.student_semesters
    ADD CONSTRAINT student_semesters_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: teacher_attendance teacher_attendance_marked_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.teacher_attendance
    ADD CONSTRAINT teacher_attendance_marked_by_fkey FOREIGN KEY (marked_by) REFERENCES public.users(id);


--
-- Name: teacher_attendance teacher_attendance_teacher_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.teacher_attendance
    ADD CONSTRAINT teacher_attendance_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.users(id);


--
-- Name: timetable_entries timetable_entries_class_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.timetable_entries
    ADD CONSTRAINT timetable_entries_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id);


--
-- Name: timetable_entries timetable_entries_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.timetable_entries
    ADD CONSTRAINT timetable_entries_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.curriculum_courses(id);


--
-- Name: timetable_entries timetable_entries_teacher_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.timetable_entries
    ADD CONSTRAINT timetable_entries_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.users(id);


--
-- PostgreSQL database dump complete
--

\unrestrict ZVaTehC8ZLbaqYkpCwR5J9ZwTLhLqsBN5j3fB0RZ2poVIJ5NjftolkFXSaqHkbc

