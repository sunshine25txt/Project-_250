# School Management System

React frontend + Go API on a shared PostgreSQL database. The frontend serves the API same-origin at `/api`.

## Quick start (Docker)

1. Copy `.env.example` to `.env` and set:
   - PostgreSQL password
   - JWT signing secret (≥ 32 bytes of entropy)
   - Bootstrap admin name, email, and password
2. For local HTTP, set `AUTH_COOKIE_INSECURE=true`. Keep the secure default in production (HTTPS).
3. Run:
   ```sh
   docker compose up --build
   ```
4. Open http://localhost:3000. The API runs embedded migrations before accepting traffic.
5. Sign in as the admin, then set up in this order:
   1. **Class Management → Academic calendar**: create the academic year and semester
   2. Add class sections and activate the semester
   3. Assign subjects from **Curriculum** to each class
   4. Create or admit students

## Run without Docker

**Requirements:** PostgreSQL 16, Go 1.26+, Node.js 22+

```sh
# Backend (set DATABASE_URL and auth variables first)
cd backend && go run ./cmd/server

# Frontend
cd frontend && npm ci && npm run dev
```

## Accounts

- **Public registration** creates an account application.
- **Teachers:** approve under **Accounts**.
- **Students (public):** enroll under **Class Management → Bulk enrollment and promotion**, then approve.
- **Students (direct):** create already-enrolled accounts via **Students** or **Admissions**.

## Demo data (optional, local only)

Seeds 2 classes, 2 teachers, 8 students, 4 subjects per class, and 14 days of activity (attendance, timetables, exams, fees, announcements, leave, admissions, corrections).

1. Create `.env.demo` with `SCHOOL_DEMO_PASSWORD` (12–72 bytes).
2. Start the API once so it migrates and creates the admin.
3. Seed:
   ```sh
   docker compose build backend
   docker compose run --rm --no-deps --env-from-file .env.demo backend /app/demo
   ```
   - Validate and roll back: add `--dry-run`
   - Without Docker: export `DATABASE_URL` and `SCHOOL_DEMO_PASSWORD`, then `go run ./cmd/demo` from `backend`

**Logins** (all use the `SCHOOL_DEMO_PASSWORD`):

| Role | Email |
|---|---|
| Teachers | `teacher.5a@school-practice.example.test`, `teacher.6a@school-practice.example.test` |
| Students 5A | `student.5a.1@…` to `student.5a.4@school-practice.example.test` |
| Students 6A | `student.6a.1@…` to `student.6a.4@school-practice.example.test` |

- Re-running fills in missing seeded records only. Records edited in the app keep their passwords and workflow decisions.
- Needs an active semester covering the demo dates, or an empty calendar (the command then creates a labeled demo semester).

## Upgrading an existing database

1. Back up PostgreSQL and test the migration on a restored copy.
2. Keep the existing database volume.
3. Rotating the DB password: changing `POSTGRES_PASSWORD` in Compose does **not** change the role password on an initialized volume. Rotate it explicitly and update the app config at the same time.

**How migrations work**
- SQL files in `backend/internal/database/migrations` run in order inside a transaction.
- Applied versions and checksums are recorded, and concurrent migrations are serialized.
- Legacy enrollment, attendance, exam, invoice, and payment records keep their IDs.
- Exact legacy demo accounts and catalog entries are archived.
- ⚠️ An email collision after case normalization **blocks migration**. A DBA must reconcile the accounts.

**Classes and promotion**
- Class-level labels are kept via the curriculum API.
- Classes without a dated semester show as legacy. Create dated classes for new placements.
- Bulk promotion can use a prior semester's final roster. The effective date applies to the destination enrollment, and the previous enrollment ends the day before.

## Optional integrations

| Feature | Configuration |
|---|---|
| Password-reset email | SMTP credentials |
| Google sign-in | Google OAuth client ID (optionally restrict to a Workspace domain) |
| Fee payment instructions | `FEE_PAYMENT_INSTRUCTIONS` (bank or mobile transfer details) |

The payment workflow verifies a full invoice against a submitted transfer reference.

## Verification

**Backend** (from `backend`):
```sh
go vet ./...
go test ./...
go build ./cmd/server
```

**Integration tests** (PostgreSQL):
- Set `ERP_TEST_DATABASE_URL` to a disposable DB whose role can create schemas.
- The auth integration test also needs `SCHOOL_AUTH_TEST_DATABASE_URL` (disposable DB, since it creates accounts).

**Frontend** (from `frontend`):
```sh
npm ci
npm run build
```
