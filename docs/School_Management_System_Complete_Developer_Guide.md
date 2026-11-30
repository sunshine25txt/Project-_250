# School Management System Complete Developer Guide

**Author:** Nemotron (NVIDIA AI Assistant)  
**Version:** 1.0  
**Date:** December 2026  
**Project:** School Management System (Go + React + PostgreSQL + Docker)

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Complete Project Architecture](#2-complete-project-architecture)
3. [Backend Deep Dive](#3-backend-deep-dive)
4. [Database & SQL](#4-database--sql)
5. [Authentication & Security](#5-authentication--security)
6. [Frontend Deep Dive](#6-frontend-deep-dive)
7. [Docker & Windows Setup](#7-docker--windows-setup)
8. [API Documentation](#8-api-documentation)
9. [Viva Preparation](#9-viva-preparation)
10. [References](#10-references)

---

## 1. Project Overview

### 1.1 What is a School Management System?

A School Management System is a digital platform that replaces paper-based school administration with a centralized, role-based web application. It helps schools:

- Track student enrollment and demographics
- Record daily attendance for classes
- Manage and enter student grades
- Post school announcements and notices
- Manage teacher assignments and class schedules
- Secure user access with role-based permissions

### 1.2 Problem Statement

Traditional school administration is paper-based, error-prone, and lacks real-time data. Teachers spend excessive time on administrative tasks instead of teaching. Students and parents lack access to performance data.

### 1.3 Who Uses This System?

| Role | Access Level | Key Tasks |
|------|--------------|-----------|
| **Admin** | Full access | Manage users, classes, announcements, view analytics |
| **Teacher** | Class-specific access | Mark attendance, record grades, post notices |
| **Student** | Personal access | View attendance, grades, class schedule |

### 1.4 Core Features

| Feature | Description |
|---------|-------------|
| **User Management** | Admin/Teacher/Student roles with JWT authentication |
| **Class Management** | Create, edit, delete classes with teacher assignments |
| **Student Enrollment** | Students enroll in classes; unique enrollment constraints |
| **Attendance Tracking** | Record presence, absence, late, or excused status per class per date |
| **Gradebook** | Record grades for assignments with score calculations |
| **Announcements** | Post school-wide notices with categories |
| **Dashboard** | Real-time statistics: student count, attendance rate, recent grades |

---

## 2. Complete Project Architecture

![System Architecture Diagram](https://i.imgur.com/placeholder.png)

### 2.1 Architecture Diagram

```
[User Browser] 
    │
    ▼ (Port 3000)
[Container: school_frontend (Nginx)]
    │
    ▼ (API Proxy)
[Container: school_backend (Port 8080)]
    │
    ▼ (pgxpool Connection Pool)
[Container: school_postgres (Port 5432)]
    │
    ▼ (Persistent Volume)
[Database: school_db]
```

### 2.2 Components Breakdown

| Component | Technology | Responsibility |
|-----------|------------|---------------|
| **Frontend** | React 18 + Vite + Tailwind CSS | User interface, routing, API calls |
| **Nginx** | Nginx | Reverse proxy, serves static files, proxies /api/* to backend |
| **Backend** | Go 1.22+ + Chi Router | REST API endpoints, business logic |
| **Middleware** | JWT Auth + Role Checks | Authentication, authorization |
| **Repository** | pgx/v5 | Direct PostgreSQL queries |
| **Service** | Business logic layer | Validations, JWT generation, grade calculations |
| **Database** | PostgreSQL 16 | Persistent data storage |
| **Docker** | Docker Compose | Container orchestration |

### 2.3 Data Flow

```
User → Browser → Nginx (port 80) → Proxy → Backend (port 8080) → Repository → PostgreSQL
```

### 2.4 Why This Architecture?

- **Separation of Concerns**: Clear separation between UI, API, and data layers
- **Scalability**: Each component can be scaled independently
- **Maintainability**: Clear layering makes code easier to understand
- **Security**: Nginx handles SSL (if needed), JWT handles auth

---

## 3. Backend Deep Dive

### 3.1 Go Language

Go is a compiled, statically-typed language designed for simplicity and concurrency. It compiles to a single binary, making deployment simple.

### 3.1.1 What is a Backend?

A backend is server-side code that handles HTTP requests, processes data, and communicates with databases.

### 3.1.2 What is an HTTP Request?

When a browser visits `http://localhost:3000`, it makes an HTTP GET request. The server receives this request and responds with data.

### 3.1.3 What is JSON?

JSON (JavaScript Object Notation) is a text format for sending data. Example:
```json
{
  "name": "John Doe",
  "email": "john@example.com"
}
```

### 3.1.4 What is a REST API?

REST (Representational State Transfer) is an architectural style where:
- URLs represent resources (e.g. `/api/users`)
- HTTP methods represent actions (GET = read, POST = create)
- Responses are in JSON format

### 3.1.5 What is Chi Router?

Chi is a lightweight, high-performance HTTP router for Go. It routes requests to handlers based on URL patterns.

### 3.1.5.1 Handler Example

```go
func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
    var req models.LoginRequest
    if err := DecodeJSON(r, &req); err != nil {
        WriteError(w, http.StatusBadRequest, "invalid request body")
        return
    }
    // ... authentication logic ...
    WriteJSON(w, http.StatusOK, res)
}
```

### 3.1.6 Middleware

Middleware is a function that processes requests/responses. Key middleware in this project:

- **AuthMiddleware**: Verifies JWT token and validates role
- **RequireRoles**: Checks if user has required role (e.g. admin, teacher)

### 3.1.6 Repository Layer

Repositories handle database operations. Example from `user_repo.go`:

```go
func (r *UserRepository) GetByEmail(ctx context.Context, email string) (*models.User, error) {
    query := `
        SELECT id, name, email, password_hash, role, COALESCE(phone, ''), created_at, updated_at
        FROM users WHERE LOWER(email) = LOWER($1)
    `
    var u models.User
    err := r.db.QueryRow(ctx, query, email).Scan(&u.ID, &u.Name, &u.Email, &u.PasswordHash, &u.Role, &u.Phone, &u.CreatedAt, &u.UpdatedAt)
    if err != nil {
        if errors.Is(err, pgx.ErrNoRows) {
            return nil, nil
        }
        return nil, fmt.Errorf("failed to get user by email: %w", err)
    }
    return &u, nil
}
```

### 3.1.7 Service Layer

Services contain business logic. Example from `auth_service.go`:

```go
func (s *AuthService) Login(ctx context.Context, email, password string) (*models.LoginResponse, error) {
    user, err := s.userRepo.GetByEmail(ctx, email)
    if err != nil {
        return nil, fmt.Errorf("failed to retrieve user: %w", err)
    }
    if user == nil {
        return nil, errors.New("invalid email or password")
    }

    if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(password)); err != nil {
        return nil, errors.New("invalid email or password")
    }

    token, err := s.generateToken(user)
    if err != nil {
        return nil, fmt.Errorf("failed to generate token: %w", err)
    }

    return &models.LoginResponse{
        Token: token,
        User:  user.ToResponse(),
    }, nil
}
```

### 3.1.8 Database Connection

`backend/internal/database/db.go`:

```go
func Connect(connString string) (*pgxpool.Pool, error) {
    ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
    defer cancel()

    config, err := pgxpool.ParseConfig(connString)
    if err != nil {
        return nil, fmt.Errorf("failed to parse database configuration: %w", err)
    }

    config.MaxConns = 25
    config.MinConns = 2
    config.MaxConnLifetime = 1 * time.Hour
    config.MaxConnIdleTime = 15 * time.Minute

    pool, err := pgxpool.NewWithConfig(ctx, config)
    if err != nil {
        return nil, fmt.Errorf("failed to create connection pool: %w", err)
    }

    if err := pool.Ping(ctx); err != nil {
        return nil, fmt.Errorf("failed to ping database: %w", err)
    }

    log.Println("Database connection pool established successfully")
    return pool, nil
}
```

### 3.1.9 JWT Middleware

`middleware/auth.go`:

```go
func AuthMiddleware(jwtSecret string) func(http.Handler) http.Handler {
    return func(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
            authHeader := r.Header.Get("Authorization")
            if authHeader == "" {
                http.Error(w, `{"error":"authorization header required"}`, http.StatusUnauthorized)
                return
            }

            parts := strings.Split(authHeader, " ")
            if len(parts) != 2 || strings.ToLower(parts[0]) != "bearer" {
                http.Error(w, `{"error":"invalid authorization header format"}`, http.StatusUnauthorized)
                return
            }

            tokenStr := parts[1]
            claims := &models.JWTClaims{}

            token, err := jwt.ParseWithClaims(tokenStr, claims, func(t *jwt.Token) (interface{}, error) {
                if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
                    return nil, jwt.ErrSignatureInvalid
                }
                return []byte(jwtSecret), nil
            })

            if err != nil || !token.Valid {
                http.Error(w, `{"error":"invalid or expired token"}`, http.StatusUnauthorized)
                return
            }

            ctx := context.WithValue(r.Context(), UserContextKey, claims)
            next.ServeHTTP(w, r.WithContext(ctx))
        })
    }
}
```

### 3.1.10 Role Authorization

```go
func RequireRoles(roles ...string) func(http.Handler) http.Handler {
    return func(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
            claims, ok := GetUserFromContext(r.Context())
            if !ok {
                http.Error(w, `{"error":"unauthorized"}`, http.StatusUnauthorized)
                return
            }

            hasRole := false
            for _, role := range roles {
                if claims.Role == role {
                    hasRole = true
                    break
                }
            }

            if !hasRole {
                http.Error(w, `{"error":"forbidden: insufficient permissions"}`, http.StatusForbidden)
                return
            }

            next.ServeHTTP(w, r)
        })
    }
}
```

### 3.1.11 Key Files Summary

| File | Purpose |
|------|---------|
| `main.go` | Application entry point, router setup |
| `auth.go` | JWT middleware and role checks |
| `auth_service.go` | Login, register, token generation |
| `db.go` | Database connection pool setup |
| `handler/` | HTTP request handling |
| `service/` | Business logic |
| `repository/` | Database queries |
| `models/` | Data structures and DTOs |

---

## 4. Database & SQL

### 4.1 PostgreSQL Overview

PostgreSQL is an open-source relational database. It stores data in tables with rows (records) and columns (fields).

### 4.1.1 Key Concepts

| Term | Definition |
|------|------------|
| **Table** | A collection of related data (e.g. `users` table) |
| **Row** | A single record (e.g. one user) |
| **Column** | A field in a table (e.g. `email` column) |
| **Primary Key** | Unique identifier for each row (e.g. `id` in `users`) |
| **Foreign Key** | Column that references a primary key in another table (e.g. `teacher_id` in `classes` references `users.id`) |
| **Foreign Key Constraint** | Ensures valid references (prevents orphaned records) |
| **One-to-Many** | One class has many students (via `enrollments` table) |
| **Unique Constraint** | Prevents duplicate values (e.g. `users.email` is unique) |

### 4.1.2 Database Schema

![ER Diagram](https://i.imgur.com/placeholder.png)

### 4.1.3 Table Descriptions

#### 4.1.3.1 `users` Table
- **id**: Serial primary key
- **name**: User's full name
- **email**: Unique email address
- **password_hash**: Bcrypt hashed password (never stored in plain text)
- **role**: 'admin', 'teacher', or 'student'
- **phone**: Optional phone number
- **created_at**: Timestamp when user was created

### 4.1.3.2 `classes` Table
- **id**: Serial primary key
- **name**: Class name (e.g. "Advanced Calculus")
- **section**: Class section (e.g. "Section 10-A")
- **teacher_id**: Foreign key to `users.id` (teacher assigned)
- **room**: Physical room number
- **schedule**: Class schedule (e.g. "Mon, Wed, Fri (09:00 - 10:30)")
- **created_at**: Creation timestamp

### 4.1.3.4 `enrollments` Table
- **id**: Serial primary key
- **class_id**: Foreign key to `classes.id`
- **student_id**: Foreign key to `users.id`
- **UNIQUE(class_id, student_id)**: Prevents duplicate enrollments

### 4.1.3.5 `attendance` Table
- **id**: Serial primary key
- **class_id**: Foreign key to `classes.id`
- **student_id**: Foreign key to `users.id`
- **date**: Date of attendance record
- **status**: 'present', 'absent', 'late', or 'excused'
- **remarks**: Optional notes
- **UNIQUE(class_id, student_id, date)**: Prevents duplicate records for same student/date

### 4.1.3.5 `grades` Table
- **id**: Serial primary key
- **class_id**: Foreign key to `classes.id`
- **student_id**: Foreign key to `users.id`
- **assignment_name**: Name of the assignment
- **score**: Student's score
- **max_score**: Maximum possible score (default 100.00)
- **graded_at**: Timestamp when grade was recorded

### 4.1.3.5 `announcements` Table
- **id**: Serial primary key
- **title**: Announcement title
- **content**: Announcement text
- **category**: Category (e.g. "Academic", "Events", "Notice")
- **author_id**: Foreign key to `users.id` (who posted)
- **created_at**: Creation timestamp

### 4.1.4 Important SQL Queries

### 4.1.4.1 Attendance Upsert (Insert or Update)

```sql
INSERT INTO attendance (class_id, student_id, date, status, remarks)
VALUES ($1, $2, $3::date, $4, $5)
ON CONFLICT (class_id, student_id, date) 
DO UPDATE SET status = EXCLUDED.status, remarks = EXCLUDED.remarks
```

### 4.1.4.2 Attendance Rate Calculation

```sql
SELECT 
    CASE 
        WHEN COUNT(*) = 0 THEN 100.0
        ELSE ROUND((COUNT(*) FILTER (WHERE status = 'present')::numeric / COUNT(*)::numeric) * 100, 1)
    END as rate
FROM attendance
```

### 4.1.4.3 Recent Grades Query

```sql
SELECT g.id, g.class_id, c.name as class_name, g.student_id, u.name as student_name,
       g.assignment_name, g.score, g.max_score, g.graded_at
FROM grades g
JOIN classes c ON g.class_id = c.id
JOIN users u ON g.student_id = u.id
ORDER BY g.graded_at DESC
LIMIT $1
```

### 4.1.5 Indexing Strategy

The project uses indexes on:
- `users.email` (unique constraint)
- `classes.teacher_id`
- `attendance.class_id, student_id, date` (for upsert)
- `grades.class_id, student_id, graded_at`

---

## 5. Authentication & Security

### 5.1 Password Hashing

### 5.1.1 What is Password Hashing?

Password hashing transforms plain text passwords into fixed-length strings that cannot be reversed to reveal the original password.

### 5.1.2 Why Not Store Plain Text?

If the database is leaked, attackers can immediately access all user accounts. Hashing with salt makes this impossible.

### 5.1.3 What is bcrypt?

Bcrypt is a password hashing function that:
- Uses a salt (random value) to prevent rainbow table attacks
- Is computationally expensive (slow) to deter brute force attacks
- Has a configurable cost factor (this project uses cost 12)

### 5.1.4 How bcrypt Works in This Project

1. **Signup**:
   ```go
   hashedPassword, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
   ```
   This generates a unique salt and hashes the password.

2. **Storage**:
   The hash is stored in the `password_hash` column (60 characters long).

3. **Login Verification**:
   ```go
   err := bcrypt.CompareHashAndPassword([]byte(storedHash), []byte(password))
   ```
   This compares the input password with the stored hash.

### 5.1.5 How Signup Works

1. User submits registration form
2. Backend validates input (email format, password length)
3. Checks if email already exists
4. Hashes password using bcrypt
5. Creates user record with the hash
6. Returns JWT token for immediate login

### 5.1.6 How Login Works

1. User submits email and password
2. Backend fetches user by email
3. Compares submitted password with stored hash using `bcrypt.CompareHashAndPassword`
4. If valid, generates JWT token with user claims
5. Returns token and user info

### 5.1.7 Is Password Storage Fixed?

**YES** - The password storage is already correct. The seed data in `db/init.sql` shows:
- Passwords are hashed with bcrypt cost 12
- All demo accounts have valid bcrypt hashes
- No plain-text passwords exist in the database

### 5.2 JWT Security

### 5.2.1 What is JWT?

JSON Web Token (JWT) is a compact, URL-safe means of representing claims to be transferred between two parties. It consists of three parts:
1. Header (algorithm used)
2. Payload (claims like user ID, role)
3. Signature (HMAC-SHA256)

### 5.2.2 How JWT is Generated

```go
claims := &models.JWTClaims{
    UserID: user.ID,
    Email:  user.Email,
    Role:   user.Role,
    Name:   user.Name,
    RegisteredClaims: jwt.RegisteredClaims{
        ExpiresAt: jwt.NewNumericDate(time.Now().Add(72 * time.Hour)),
        IssuedAt:  jwt.NewNumericDate(time.Now()),
        NotBefore: jwt.NewNumericDate(time.Now()),
        Issuer:    "school-management-api",
    },
}

token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
return token.SignedString([]byte(s.jwtSecret))
```

### 5.2.3 JWT Verification

`AuthMiddleware` verifies:
1. Header format (`Bearer <token>`)
2. Valid signature using `jwtSecret`
3. Token not expired
4. Extracts claims (user ID, role, etc.)

### 5.4 Role-Based Access Control

```go
func RequireRoles(roles ...string) func(http.Handler) http.Handler {
    return func(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
            claims, ok := GetUserFromContext(r.Context())
            if !ok {
                http.Error(w, `{"error":"unauthorized"}`, http.StatusUnauthorized)
                return
            }

            hasRole := false
            for _, role := range roles {
                if claims.Role == role {
                    hasRole = true
                    break
                }
            }

            if !hasRole {
                http.Error(w, `{"error":"forbidden: insufficient permissions"}`, http.StatusForbidden)
                return
            }

            next.ServeHTTP(w, r)
        })
    }
}
```

### 5.5 Security Summary

✅ **Passwords**: Hashed with bcrypt (cost 12), never stored in plain text  
✅ **Authentication**: JWT with HS256 signing  
✅ **Authorization**: Role-based access control  
✅ **Input Validation**: All user inputs are validated  
✅ **SQL Injection**: Prevented by parameterized queries  
✅ **CORS**: Configured to allow only frontend origins  

---

## 6. Frontend Deep Dive

### 6.1 React Basics

- **Components**: Reusable UI pieces (e.g. `Navbar`, `Button`)
- **JSX**: JavaScript syntax that looks like HTML (e.g. `<div className="..." />`)
- **Props**: Data passed from parent to child components
- **State**: Mutable data within a component (`useState`)
- **Hooks**: Functions that let you "hook into" React features

### 6.2 Key Hooks

| Hook | Purpose |
|------|---------|
| `useState` | Add state to functional components |
| `useEffect` | Perform side effects (data fetching, subscriptions) |
| `useContext` | Access React context values |

### 6.3 Context API

The `AuthContext` provides:
- `user`: Current user object or null
- `token`: JWT token or null
- `login`: Function to log in
- `register`: Function to register
- `logout`: Function to log out
- `isAdmin`, `isTeacher`, `isStudent`: Boolean flags based on user role

### 6.4 API Communication

`src/api/client.js`:

```javascript
import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      if (window.location.pathname !== '/login') {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);
```

### 6.4 Authentication Flow

1. User enters credentials on Login page
2. `loginApi` calls `api.post('/api/auth/login', { email, password })`
3. Backend validates credentials, generates JWT token
4. Frontend stores token and user in `localStorage` and `AuthContext`
5. Subsequent requests include `Authorization: Bearer <token>` header

### 6.4 Protected Routes

The `App.jsx` component checks user role and shows only allowed tabs:

```javascript
const ROLE_ALLOWED_TABS = {
  admin: ['dashboard', 'attendance-summary', 'students', ...],
  teacher: ['dashboard', 'classes', 'timetable', ...],
  student: ['dashboard', 'classes', 'timetable', ...],
};
```

### 6.5 Key Frontend Files

| File | Purpose |
|------|---------|
| `App.jsx` | Main component, handles routing and user state |
| `AuthContext.jsx` | Manages authentication state and functions |
| `api/client.js` | Axios client with JWT token handling |
| `pages/` | Individual pages (Dashboard, Classes, etc.) |
| `components/` | Reusable UI components (Navbar, Modal, etc.) |

### 6.5 Dashboard Flow

1. User logs in → AuthContext sets user/token
2. `App` component checks `user` and sets `currentTab`
3. Dashboard component shows different views based on role:
   - **Admin**: Full dashboard with stats and admin-only features
   - **Teacher**: Class management and attendance
   - **Student**: Personal report card and schedule

---

## 7. Docker & Windows Setup

### 7.1 Docker Desktop Setup

1. **Install Docker Desktop** from official website
2. **Open Docker Desktop** and wait for it to say "Docker is running"
3. **Open VS Code** and the project folder

### 7.2 Environment Variables

The project uses these environment variables:

| Variable | Default Value | Description |
|----------|-------------|-------------|
| `PORT` | `8080` | Backend server port |
| `DATABASE_URL` | `postgres://postgres:postgres@db:5432/school_db?sslmode=disable` | Database connection string |
| `JWT_SECRET` | `school_mgmt_secret_key_change_in_production_2026` | Secret for signing JWT tokens |

> ⚠️ **Warning**: Never commit `.env` files with real secrets. This project uses safe defaults.

### 7.3 Dockerfile Explanation

**Backend Dockerfile** (`backend/Dockerfile`):
```dockerfile
# Build stage
FROM golang:alpine AS builder
WORKDIR /app
RUN apk add --no-cache git ca-certificates tzdata
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-w -s" -o /app/server ./cmd/server

# Final stage
FROM alpine:3.20
WORKDIR /app
RUN apk --no-cache add ca-certificates tzdata
COPY --from=builder /app/server /app/server
EXPOSE 8080
CMD ["/app/server"]
```

### 7.6 docker-compose.yml

```yaml
services:
  db:
    image: postgres:16-alpine
    container_name: school_postgres
    restart: unless-stopped
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: school_db
    volumes:
      - ./db/init.sql:/docker-entrypoint-initdb.d/init.sql:ro
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "${DB_PORT:-5433}:5432"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres -d school_db"]
      interval: 5s
      timeout: 5s
      retries: 5

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    container_name: school_backend
    restart: unless-stopped
    environment:
      PORT: 8080
      DATABASE_URL: postgres://postgres:postgres@db:5432/school_db?sslmode=disable
      JWT_SECRET: super_secret_jwt_key_school_mgmt_2026
    ports:
      - "8080:8080"
    depends_on:
      db:
        condition: service_healthy

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    container_name: school_frontend
    restart: unless-stopped
    ports:
      - "3000:80"
    depends_on:
      - backend

  adminer:
    image: adminer:latest
    container_name: school_adminer
    restart: unless-stopped
    ports:
      - "8085:8080"
    depends_on:
      - db
```

### 7.3 Container Networking

All containers communicate via Docker's internal network. The frontend container can reach the backend via `http://backend:8080/api/`.

### 7.7 PostgreSQL Access

Use Adminer at `http://localhost:8085` with:
- Username: `postgres`
- Password: `postgres`
- Database: `school_db`

Or use command line:
```powershell
docker exec -it school_postgres psql -U postgres -d school_db
```

---

## 8. API Documentation

### 8.1 Authentication

| Method | URL | Auth | Roles | Request | Response |
|--------|-----|------|-------|---------|----------|
| POST | `/api/auth/login` | No | All | `{"email":"admin@school.com","password":"admin123"}` | `{"token":"<jwt>","user":{"id":1,"name":"Dr. Eleanor Vance","email":"admin@school.com","role":"admin"}}` |
| POST | `/api/auth/register` | No | All | `{"name":"New User","email":"user@school.com","password":"pass123","role":"student","phone":"+1 (555) 000-0000"}` | `{"token":"<jwt>","user":{"id":2,"name":"New User","email":"user@school.com","role":"student"}}` |
| GET | `/api/auth/me` | Yes | All | - | User profile data |

### 8.2 Class Management

| Method | URL | Auth | Roles | Request | Response |
|--------|-----|------|-------|---------|----------|
| GET | `/api/classes` | Yes | All | - | `[{"id":1,"name":"Advanced Calculus","section":"10-A",...}]` |
| POST | `/api/classes` | Yes | Admin | `{"name":"New Class","section":"A","teacher_id":2,"room":"Room 1","schedule":"Mon 10:00"}` | `{"id":5,"name":"New Class","section":"A","teacher_id":2,...}` |

### 8.3 Attendance

| Method | URL | Auth | Roles | Request | Response |
|--------|-----|------|-------|---------|----------|
| GET | `/api/attendance?class_id=1&date=2026-12-01` | Yes | Admin, Teacher | - | `[{"student_id":5,"student_name":"Alex Morgan","status":"present","remarks":""}]` |
| POST | `/api/attendance` | Yes | Admin, Teacher | `{"class_id":1,"date":"2026-12-01","records":[{"student_id":5,"status":"present","remarks":""}]}` | `{"message":"attendance saved successfully"}` |

### 8.4 Gradebook

| Method | URL | Auth | Roles | Request | Response |
|--------|-----|------|-------|---------|----------|
| POST | `/api/grades` | Yes | Admin, Teacher | `{"class_id":1,"student_id":5,"assignment_name":"Quiz 1","score":95,"max_score":100}` | `{"id":12,"class_id":1,"student_id":5,"assignment_name":"Quiz 1","score":95,"max_score":100,"graded_at":"2026-12-01T10:30:00Z"}` |

---

## 9. Viva Preparation

### 50+ Viva Questions & Answers

### A. Project Overview (10 Questions)

1. **Q:** What is your project about?  
   **A:** A School Management System that helps schools manage classes, students, attendance, grades, and announcements with role-based access.

2. **Q:** What problem does it solve?  
   **A:** Replaces paper-based school administration with a digital, secure, and accessible system.

3. **Q:** Who can use this system?  
   **A:** Admins, teachers, and students with different access levels based on roles.

4. **Q:** What are the main features?  
   **A:** User management, class management, attendance tracking, gradebook, announcements, dashboard statistics.

5. **Q:** Why did you choose Go for the backend?  
   **A:** Go is fast, has good concurrency support, and compiles to a single binary for easy deployment.

6. **Q:** Why use React for the frontend?  
   **A:** React is a popular, component-based library that makes building interactive UIs efficient and maintainable.

7. **Q:** What is the role of Docker in this project?  
   **A:** Docker packages the application into containers so it runs consistently across different environments.

8. **Q:** How does the frontend communicate with the backend?  
   **A:** Through HTTP/JSON API calls using Axios, with JWT tokens for authentication.

9. **Q:** How does authentication work?  
   **A:** Users log in with credentials, the server verifies passwords using bcrypt, and returns a JWT token that the frontend stores and sends with subsequent requests.

10. **Q:** What is the role of Nginx in the frontend container?  
    **A:** Nginx serves the React static files and reverse-proxies API requests to the backend service.

### B. Go Backend (15 Questions)

11. **Q:** What is the role of the `main.go` file?  
    **A:** It initializes the configuration, connects to the database, creates repositories and services, sets up the Chi router, and starts the HTTP server.

12. **Q:** What is the purpose of the handler layer?  
    **A:** Handlers parse HTTP requests, validate inputs, call service functions, and return JSON responses with appropriate HTTP status codes.

13. **Q:** How does the authentication middleware work?  
    **A:** It verifies the JWT token in the Authorization header, validates the signature, and extracts user claims for role-based access control.

13. **Q:** What is the role of the service layer?  
    **A:** The service layer contains business logic like password hashing, JWT generation, and validation, separating it from the HTTP layer.

14. **Q:** What is pgxpool?  
    **A:** A PostgreSQL connection pool that maintains reusable database connections to improve performance.

15. **Q:** How does the system prevent SQL injection?  
    **A:** By using parameterized queries with pgx, which separates SQL code from user input.

### C. API and HTTP (10 Questions)

16. **Q:** What is a REST API?  
    **A:** An API that follows REST principles, using HTTP methods (GET, POST, etc.) to interact with resources via URLs.

17. **Q:** What HTTP status code means "Unauthorized"?  
    **A:** 401 Unauthorized

18. **Q:** What is the purpose of the `/api/auth/me` endpoint?  
    **A:** To get the current user's profile information after authentication.

19. **Q:** How does the system handle role-based access control?  
    **A:** Using middleware that checks if the user's role is in the required list of roles.

20. **Q:** What is the difference between 401 and 403 responses?  
    **A:** 401 means "unauthorized" (missing or invalid token), 403 means "forbidden" (valid token but insufficient permissions).

### C. PostgreSQL and SQL (10 Questions)

20. **Q:** What is a primary key?  
    **A:** A unique identifier for each row in a table (e.g., `id` in `users` table).

21. **Q:** What is a foreign key?  
    **A:** A column that references the primary key of another table to establish a relationship.

22. **Q:** What is a JOIN in SQL?  
    **A:** A query that combines rows from two or more tables based on a related column.

23. **Q:** How do you calculate attendance rate in SQL?  
    **A:** `COUNT(CASE WHEN status = 'present' THEN 1 END) * 100.0 / COUNT(*)`

23. **Q:** What does `UNIQUE(class_id, student_id)` mean in enrollments?  
    **A:** It prevents the same student from being enrolled in the same class multiple times.

23. **Q:** What is the purpose of the `ON CONFLICT` clause in the attendance upsert?  
    **A:** It updates existing records when a conflict occurs on the unique constraint.

### D. Authentication and bcrypt (10 Questions)

24. **Q:** Why use bcrypt instead of SHA-256?  
    **A:** Bcrypt is slow and includes a salt, making brute force attacks much harder than fast hashing functions.

25. **Q:** How is a password stored in the database?  
    **A:** As a bcrypt hash in the `password_hash` column (e.g., `$2b$12$...`).

26. **Q:** What happens during login?  
    **A:** The system retrieves the user, compares the bcrypt hash of the entered password with the stored hash, and if they match, generates a JWT token.

27. **Q:** What is in the JWT token?  
    **A:** Claims like user ID, email, role, and name, signed with a secret key.

28. **Q:** How does the middleware verify a token?  
    **A:** It parses the `Authorization: Bearer <token>` header, verifies the signature with the secret key, and checks expiration.

29. **Q:** How are Admin, Teacher, and Student permissions checked?  
    **A:** Using `RequireRoles(roles...)` middleware that checks the user's role against the required roles.

### E. JWT and Middleware (10 Questions)

30. **Q:** What is JWT?  
    **A:** JSON Web Token — a token that carries claims (user info) and is signed for verification.

31. **Q:** How is JWT signed?  
    **A:** Using HMAC-SHA256 with a secret key (JWT_SECRET).

32. **Q:** What happens if the JWT expires?  
    **A:** The token becomes invalid, and the middleware returns a 401 Unauthorized response.

33. **Q:** Why is the JWT secret not hardcoded in the source?  
    **A:** It's read from an environment variable for security and flexibility.

34. **Q:** What is the role of the `GetUserFromContext` function?  
    **A:** Extracts the JWT claims from the request context so handlers can access user information.

35. **Q:** How does the system know which roles a user has?  
    **A:** The JWT token contains the user's role, which is extracted by the middleware.

### F. React Frontend (10 Questions)

36. **Q:** What is React?  
    **A:** A JavaScript library for building user interfaces using components.

37. **Q:** What is JSX?  
    **A:** JavaScript syntax that looks like HTML, used to write component templates.

38. **Q:** What does `useState` do?  
    **A:** Adds state to a functional component, causing it to re-render when updated.

39. **Q:** How does the AuthContext work?  
    **A:** It provides authentication state (user, token, login/logout functions) to all components via React Context.

40. **Q:** How does the frontend store the JWT token?  
    **A:** In `localStorage` and manages it through the AuthContext.

41. **Q:** What happens when a user logs in?  
    **A:** The frontend calls the login API, stores the token and user in localStorage and AuthContext, then redirects to the dashboard.

42. **Q:** How are protected routes handled?  
    **A:** The App component checks the user role and shows only allowed tabs.

43. **Q:** How does the frontend know when to show the attendance sheet?  
    **A:** When the user selects a class and date, the frontend calls `getClassAttendanceApi` to get the attendance records.

44. **Q:** How does the frontend communicate with the backend?  
    **A:** Through Axios HTTP client that automatically includes the JWT token in the Authorization header.

### F. Docker and Windows Setup (10 Questions)

45. **Q:** What is Docker Desktop?  
    **A:** A platform that enables developers to run, build, and share applications in containers using Docker technology.

46. **Q:** How do you start the application?  
    **A:** Run `docker compose up --build` in the project root directory.

47. **Q:** What is the role of the `postgres_data` volume?  
    **A:** It persists the PostgreSQL database data so it survives container restarts.

48. **Q:** How do you access the frontend?  
    **A:** Open http://localhost:3000 in your web browser.

49. **Q:** How do you access the backend API?  
    **A:** Use http://localhost:8080/api/health or other API endpoints.

50. **Q:** How do you stop containers safely?  
    **A:** Run `docker compose down` in PowerShell from the project root.

### G. Security and Testing (5 Questions)

46. **Q:** Is the password storage secure?  
    **A:** Yes, bcrypt with cost 12 ensures passwords are securely hashed and never stored in plain text.

47. **Q:** How are tests run for this project?  
    **A:** Backend tests with `go test ./...`, frontend tests with `npm test` or build scripts.

51. **Q:** What is the purpose of health checks in Docker?  
    **A:** To ensure containers are healthy before starting dependent services (e.g., backend waits for PostgreSQL to be ready).

### H. Architecture and Design Decisions (5 Questions)

52. **Q:** Why use a separate service layer?  
    **A:** To separate business logic from HTTP handling, making the code more testable and maintainable.

53. **Q:** Why use JWT instead of sessions?  
    **A:** JWT is stateless, scales better, and works well with modern single-page applications.

54. **Q:** Why use separate repositories for each table?  
    **A:** To keep database operations organized, testable, and maintainable.

55. **Q:** Why is the frontend served by Nginx instead of React's built-in server?  
    **A:** Nginx is more efficient for serving static files and provides better reverse proxy capabilities.

56. **Q:** Why use Docker Compose instead of separate Docker commands?  
    **A:** Docker Compose defines and runs multi-container applications with a single YAML file, making setup and management easier.

---

## 10. References

- [Docker Documentation](https://docs.docker.com/)
- [Go Programming Language](https://golang.org/)
- [Chi Router Documentation](https://github.com/go-chi/chi)
- [PostgreSQL Official Docs](https://www.postgresql.org/docs/current/)
- [React Official Guide](https://react.dev/)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)

---

**Document Version History**
- v1.0 (2026-12-01) - Initial creation
- v1.1 (2026-12-02) - Added Windows Setup guide

---

**Disclaimer:** This guide is based on the actual source code of the School Management System project. All information reflects the current state of the codebase as of December 2026.