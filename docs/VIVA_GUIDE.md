# VIVA_GUIDE.md — School Management System

**Purpose:** University CSE project viva preparation guide  
**Based on:** Actual current source code in this repository  
**Project:** School Management System (Go backend + React frontend + PostgreSQL + Docker)

---

## How to Use This Guide

1. Read the relevant source files while reading each section
2. Memorize short answers for quick-fire questions
3. Practice explaining longer answers aloud
4. Have the project running (docker compose up) for live demo

---

## A. PROJECT OVERVIEW

### Q1. What is your project?
**A:** A School Management System — a full-stack web application for managing classes, students, teachers, attendance, grades, and announcements. It uses Go + Chi + PostgreSQL for the backend, React + Vite + Tailwind for the frontend, and Docker Compose for deployment.

### Q2. What problem does it solve?
**A:** Schools need a centralized system to track student enrollment, record attendance, enter grades, post announcements, and manage users with role-based access. This system replaces paper records with a digital dashboard.

### Q3. Who are the users?
**A:** Three roles:
- **Admin** — full access: manage users, classes, announcements, view stats
- **Teacher** — manage classes they teach, mark attendance, record grades, post announcements
- **Student** — view own attendance, grades, and classes

### Q4. What technologies did you use?
**A:**
| Layer | Technology |
|-------|------------|
| Backend Language | Go 1.22+ |
| Backend Router | Chi v5 |
| Database | PostgreSQL 16 |
| DB Driver | pgx/v5 (pgxpool) |
| Auth | JWT (HS256) + bcrypt |
| Frontend | React 18 + Vite |
| Styling | Tailwind CSS |
| Icons | Lucide React |
| Deployment | Docker Compose (multi-stage builds) |
| Reverse Proxy | Nginx |

### Q5. What is the architecture?
**A:** Three-tier backend: Handler → Service → Repository. Frontend talks to backend via Axios over HTTP/JSON. Nginx reverse-proxies `/api/*` to the Go backend.

---

## B. GO BACKEND

### Q6. What is Go?
**A:** Go is a compiled, statically-typed language by Google. It is used here for the backend API server because it is fast, has strong concurrency support, and compiles to a single binary.

### Q7. What is Chi router?
**A:** Chi is a lightweight Go HTTP router. It routes incoming requests (e.g. `POST /api/auth/login`) to the correct handler function. It supports route groups and middleware.

### Q8. What is the Handler layer?
**A:** Handlers (in `backend/internal/handler/`) receive HTTP requests, read parameters and JSON bodies, call service functions, and return JSON responses with appropriate HTTP status codes.

### Q9. What is the Service layer?
**A:** Services (in `backend/internal/service/`) contain business logic: password hashing, JWT generation, validation, grade calculations. They sit between handlers and repositories.

### Q10. What is the Repository layer?
**A:** Repositories (in `backend/internal/repository/`) perform direct SQL queries against PostgreSQL using pgxpool. Each repository handles one table (users, classes, attendance, grades, announcements).

### Q11. What are Models?
**A:** Models (in `backend/internal/models/models.go`) define Go structs for database records and API request/response bodies (e.g. `User`, `LoginRequest`, `Class`, `Grade`).

### Q12. What is a database connection pool?
**A:** pgxpool maintains a pool of reusable PostgreSQL connections so the app doesn't open/close a connection for every request. Configured in `backend/internal/database/db.go` with `MaxConns=25`, `MinConns=2`.

### Q13. Walk me through main.go
**A:** `backend/cmd/server/main.go`:
1. Loads config (PORT, DATABASE_URL, JWT_SECRET)
2. Connects to PostgreSQL
3. Creates all repositories, services, and handlers
4. Sets up Chi router with CORS, logging, recovery middleware
5. Registers routes under `/api`
6. Starts HTTP server on port 8080 with graceful shutdown

---

## C. API AND HTTP

### Q14. What is a REST API?
**A:** An API where clients make HTTP requests to URLs (endpoints) and receive JSON responses. Each endpoint represents a resource (users, classes, grades, etc.).

### Q15. What is JSON?
**A:** JavaScript Object Notation — a text format for sending data. Go structs have JSON tags (e.g. `json:"email"`) to control field names in responses.

### Q16. List all API endpoints.
**A:**
| Method | Endpoint | Description | Auth | Roles |
|--------|----------|-------------|------|-------|
| POST | /api/auth/login | Login | No | All |
| POST | /api/auth/register | Register | No | All |
| GET | /api/auth/me | Get current user | Yes | All |
| GET | /api/stats | Dashboard stats | Yes | All |
| GET | /api/announcements | List announcements | Yes | All |
| POST | /api/announcements | Create announcement | Yes | Admin, Teacher |
| DELETE | /api/announcements/{id} | Delete announcement | Yes | Admin |
| GET | /api/users | List users | Yes | Admin, Teacher |
| GET | /api/users/{id} | Get user | Yes | All |
| POST | /api/users | Create user | Yes | Admin, Teacher |
| DELETE | /api/users/{id} | Delete user | Yes | Admin |
| GET | /api/classes | List classes | Yes | All |
| GET | /api/classes/{id} | Get class details | Yes | All |
| POST | /api/classes | Create class | Yes | Admin |
| DELETE | /api/classes/{id} | Delete class | Yes | Admin |
| POST | /api/classes/{id}/enroll | Enroll student | Yes | Admin, Teacher |
| DELETE | /api/classes/{id}/students/{studentId} | Remove student | Yes | Admin, Teacher |
| GET | /api/attendance | Get class attendance | Yes | Admin, Teacher |
| POST | /api/attendance | Save attendance | Yes | Admin, Teacher |
| GET | /api/attendance/my | My attendance | Yes | Student |
| GET | /api/attendance/student | Student attendance | Yes | All |
| GET | /api/grades | List grades | Yes | All |
| POST | /api/grades | Record grade | Yes | Admin, Teacher |
| DELETE | /api/grades/{id} | Delete grade | Yes | Admin, Teacher |

### Q17. What HTTP status codes are used?
**A:** 200 OK, 201 Created, 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found, 409 Conflict, 500 Internal Server Error.

### Q18. What happens if the body is invalid JSON?
**A:** `DecodeJSON` in `response.go` returns an error, and the handler responds with 400 "invalid request body".

---

## D. POSTGRESQL AND SQL

### Q19. What is PostgreSQL?
**A:** An open-source relational database. Data is stored in tables with rows and columns. We use it to persist users, classes, enrollments, attendance, grades, and announcements.

### Q20. List all tables.
**A:** `users`, `classes`, `enrollments`, `attendance`, `grades`, `announcements`.

### Q21. Explain the users table.
**A:** id (PK, serial), name, email (unique), password_hash, role (admin/teacher/student), phone, created_at, updated_at.

### Q22. Explain the classes table.
**A:** id (PK), name, section, teacher_id (FK → users.id), room, schedule, created_at.

### Q23. Explain enrollments.
**A:** Junction table for many-to-many between classes and students. id (PK), class_id (FK), student_id (FK), unique(class_id, student_id).

### Q24. Explain attendance.
**A:** id (PK), class_id (FK), student_id (FK), date, status (present/absent/late/excused), remarks, created_at. Unique(class_id, student_id, date).

### Q25. Explain grades.
**A:** id (PK), class_id (FK), student_id (FK), assignment_name, score, max_score (default 100), graded_at.

### Q26. Explain announcements.
**A:** id (PK), title, content, category (default 'General'), author_id (FK → users.id), created_at.

### Q27. What is a foreign key?
**A:** A column that references the primary key of another table, enforcing referential integrity. Example: `classes.teacher_id → users.id`.

### Q28. What is a unique constraint?
**A:** Ensures no duplicate values. Example: `users.email` is unique so two users can't have the same email.

### Q29. What is a JOIN?
**A:** Combines rows from two tables based on a related column. Example: `classes LEFT JOIN users ON classes.teacher_id = users.id` to get the teacher's name.

### Q30. What SQL does the attendance upsert use?
**A:** `INSERT INTO attendance ... ON CONFLICT (class_id, student_id, date) DO UPDATE SET status = EXCLUDED.status, remarks = EXCLUDED.remarks` — inserts or updates if a record already exists for that class/student/date.

---

## E. AUTHENTICATION AND BCRYPT

### Q31. What is bcrypt?
**A:** A password hashing function that salt-hashes passwords so they cannot be reversed to plain text.

### Q32. Why not store passwords in plain text?
**A:** If the database is leaked, plain-text passwords expose all accounts. Bcrypt hashes are one-way — you can verify a password but not recover it.

### Q33. How does signup work?
**A:** `CreateUser` in `user_service.go` validates input, checks email uniqueness, hashes password with `bcrypt.GenerateFromPassword` (cost 12), then `UserRepository.Create` inserts the user with the hash.

### Q34. How does login work?
**A:** `AuthService.Login` in `auth_service.go`:
1. Fetch user by email
2. `bcrypt.CompareHashAndPassword(storedHash, submittedPassword)`
3. If match, generate JWT token via `generateToken`
4. Return token + user info

### Q35. Is double-hashing used?
**A:** No. Password is hashed once at signup and compared directly at login.

### Q36. What are the demo credentials?
**A:** admin@school.com / admin123, sarah.smith@school.com / teacher123, alex.morgan@school.com / student123. Seeded in `db/init.sql`.

### Q37. What password security improvements were made?
**A:** 
- Minimum password length increased from 4 to 8 characters
- bcrypt cost fixed at 12 for consistent security
- Admin registration blocked for public users (only internal/seeded)
- Password never logged or exposed in API responses

---

## F. JWT AND MIDDLEWARE

### Q38. What is JWT?
**A:** JSON Web Token — a signed token containing claims (user info) that the client sends with each request to prove identity.

### Q39. How is JWT generated?
**A:** `generateToken` in `auth_service.go` creates claims with UserID, Email, Role, Name, and RegisteredClaims (72-hour expiry), signs with HS256 using JWT_SECRET.

### Q40. How is JWT verified?
**A:** `AuthMiddleware` in `middleware/auth.go` reads the `Authorization: Bearer <token>` header, parses with `jwt.ParseWithClaims`, verifies signature, and stores claims in request context.

### Q41. How does role-based access control work?
**A:** `RequireRoles(roles...)` middleware checks if the user's role from JWT claims is in the allowed list. Returns 403 if not authorized.

### Q42. Where is JWT_SECRET stored?
**A:** Environment variable `JWT_SECRET`, with a fallback default in `config.go`. Set in docker-compose.yml.

---

## G. REACT FRONTEND

### Q43. What is React?
**A:** A JavaScript library for building user interfaces with components. Uses JSX (HTML-like syntax in JS).

### Q44. What is Vite?
**A:** A fast build tool and dev server for React.

### Q45. What is Tailwind CSS?
**A:** A utility-first CSS framework. Classes like `bg-brand-600`, `p-4`, `rounded-xl` style elements directly.

### Q46. What is Axios?
**A:** An HTTP client library. `api/client.js` creates an Axios instance with baseURL `/api` and auto-attaches the JWT token from localStorage to every request.

### Q47. What is AuthContext?
**A:** React Context (`context/AuthContext.jsx`) that provides `user`, `token`, `login`, `register`, `logout`, `isAdmin`, `isTeacher`, `isStudent` to all components.

### Q48. How does login work on the frontend?
**A:** LandingPage calls `login(email, password)` → `loginApi` POSTs to `/api/auth/login` → stores token and user in localStorage and AuthContext → redirects to Dashboard.

### Q49. How are protected routes handled?
**A:** `App.jsx` checks `user` from AuthContext. If no user, shows LandingPage. If user, shows Dashboard + sidebar. Role-based tab visibility is defined in `ROLE_ALLOWED_TABS`.

### Q50. Which pages exist?
**A:** LandingPage, Dashboard (Admin/Teacher/Student variants), Classes, Attendance, Grades, Students, Teachers, Login, PlaceholderPage.

---

## H. DOCKER AND DEPLOYMENT

### Q51. What is Docker?
**A:** A platform to package applications into containers — isolated environments with their own dependencies.

### Q52. What is Docker Compose?
**A:** A tool to define and run multi-container applications with a single `docker-compose.yml` file.

### Q53. What containers exist?
**A:** `school_postgres` (PostgreSQL 16), `school_backend` (Go API), `school_frontend` (React + Nginx), `school_adminer` (database admin UI).

### Q54. What are the ports?
**A:** Backend 8080, Frontend 3000, PostgreSQL 5433 (mapped from 5432), Adminer 8085.

### Q55. How do you start the app?
**A:** `docker compose up --build` from the project root.

### Q56. How is data preserved?
**A:** Named volume `postgres_data` mounted to `/var/lib/postgresql/data` in the postgres container.

### Q57. What does Nginx do?
**A:** Serves the React build at port 80 and proxies `/api/*` requests to `backend:8080` inside the Docker network.

---

## I. SECURITY AND TESTING

### Q58. Is password storage secure?
**A:** Yes. bcrypt with cost 12, hashes stored (not plain text), never logged.

### Q59. Is SQL injection possible?
**A:** No. All queries use parameterized arguments ($1, $2, ...) via pgx, preventing SQL injection.

### Q60. What is CORS?
**A:** Cross-Origin Resource Sharing. Configured in main.go to allow the frontend (localhost:3000, 5173) to call the backend.

### Q61. How are tests run?
**A:** `go test ./...` for backend, `npm run build` for frontend. Database tested via Docker Compose startup.

---

## J. DIFFICULT FOLLOW-UP QUESTIONS

### Q62. What happens if PostgreSQL is unavailable?
**A:** The backend fails to start — `database.Connect` calls `pool.Ping` and returns an error if it can't reach the DB. Docker Compose uses `depends_on: db: condition: service_healthy` so backend waits for postgres.

### Q63. How does attendance get stored?
**A:** Teacher selects class/date on the Attendance page → frontend sends `POST /api/attendance` with class_id, date, and records → `AttendanceService.SaveAttendance` validates status values → `AttendanceRepository.UpsertBatch` inserts/updates records in a transaction.

### Q64. What happens if a student is enrolled twice in the same class?
**A:** The `UNIQUE(class_id, student_id)` constraint on enrollments prevents duplicates. The repo uses `ON CONFLICT DO NOTHING`.

### Q65. Can a student delete a class?
**A:** No. `DeleteClass` requires `RequireRoles(models.RoleAdmin)`.

### Q66. What if JWT expires?
**A:** After 72 hours, `AuthMiddleware` rejects the token with 401. Frontend response interceptor clears localStorage and redirects to login.

### Q67. Why use separate Handler/Service/Repository layers?
**A:** Separation of concerns. Handlers deal with HTTP, services with business rules, repositories with SQL. Makes code easier to understand, test, and modify.

---

## Presentation Script (3-5 minutes)

**Introduction:** "Good morning. My project is a School Management System built with Go, React, and PostgreSQL. It helps schools manage classes, students, attendance, grades, and announcements digitally."

**Problem:** "Schools currently use paper registers for attendance and grades. This system centralizes everything with role-based access."

**Demo:** Show login with admin@school.com / admin123, dashboard stats, class management, attendance marking, grade entry.

**Architecture:** "React frontend → Nginx reverse proxy → Go Chi API → pgxpool → PostgreSQL. JWT auth with bcrypt password hashing."

**Security:** "Passwords use bcrypt cost 12, minimum 8 characters. Admin registration is restricted. JWT tokens expire in 72 hours with HS256 signing."

**Conclusion:** "The system is containerized with Docker Compose, secure with bcrypt + JWT, and ready for real school use."

---

**Files to reference during viva:**
- `backend/cmd/server/main.go` — app entry point
- `backend/internal/service/auth_service.go` — login, bcrypt, JWT
- `backend/internal/middleware/auth.go` — JWT verification, role checks
- `backend/internal/repository/*.go` — SQL queries
- `db/init.sql` — schema and seed data
- `docker-compose.yml` — container orchestration
- `frontend/src/api/client.js` — API client with token
- `frontend/src/context/AuthContext.jsx` — auth state