# School Management System

The React frontend and Go API share one PostgreSQL database. The frontend serves the API under the same origin at `/api`.

## Local setup

1. Copy [.env.example](.env.example) to `.env`. Set a PostgreSQL password, a unique JWT signing secret with at least 32 bytes of entropy, and the bootstrap administrator's name, email, and password.
2. Set `AUTH_COOKIE_INSECURE=true` for local HTTP. Use its secure default behind HTTPS in production.
3. Run `docker compose up --build` and open [the local school portal](http://localhost:3000). The API runs its embedded migrations before accepting traffic.
4. Sign in as the bootstrap administrator. In **Class Management → Academic calendar**, create the academic year and semester. Add class sections, activate the semester, and assign subjects from **Curriculum** to each class. Then create or admit students.

To work without Docker, start PostgreSQL 16, set `DATABASE_URL` and the auth variables in your shell, then run `go run ./cmd/server` from `backend`. Run `npm ci` and `npm run dev` from `frontend`. Use Go 1.26 or later and Node.js 22 or later.

Public registration opens an account application. An administrator approves teachers in **Accounts**. For public student applications, enroll the student under **Class Management → Bulk enrollment and promotion** before approval. Administrators can also create already-enrolled student accounts through **Students** and **Admissions**.

## Local demo data

The demo command is an opt-in setup for a local practice database. It adds two labeled classes, two teachers, eight students, four subjects per class, and activity over the last 14 calendar days. The scenario includes attendance, timetables, published and in-progress exams, fees and transfers, announcements, leave, admissions, and attendance corrections.

Create a local `.env.demo` file with a strong `SCHOOL_DEMO_PASSWORD` of 12–72 bytes. Start the school API once so it can migrate the database and create the administrator. Then run:

```sh
docker compose build backend
docker compose run --rm --no-deps --env-from-file .env.demo backend /app/demo
```

Use `/app/demo --dry-run` to validate the transaction and roll it back. Without Docker, export `DATABASE_URL` and `SCHOOL_DEMO_PASSWORD`, then run `go run ./cmd/demo` from `backend`.

Use email and password sign-in. Teacher emails are `teacher.5a@school-practice.example.test` and `teacher.6a@school-practice.example.test`. Student emails are `student.5a.1@school-practice.example.test` through `student.5a.4@school-practice.example.test`, and `student.6a.1@school-practice.example.test` through `student.6a.4@school-practice.example.test`. New seeded accounts share the password from `.env.demo`. The same command can be run again to fill missing seeded records. Records already saved by the seed command and edited through the app keep their passwords and workflow decisions.

Use an active semester covering the demo dates, or an empty calendar where the command can create a labeled demo semester. The data is visible in the usual dashboards and reports for the configured database.

## Upgrading an existing database

Back up PostgreSQL before deployment and validate the migration on a restored copy. Keep the existing database volume. Changing `POSTGRES_PASSWORD` in Compose does not change a PostgreSQL role password on an initialized volume. Rotate the database role password explicitly and update the application configuration at the same time.

On startup the API applies the SQL files in [the migration directory](backend/internal/database/migrations) in order within a transaction. It records applied versions and checksums and serializes concurrent migrations. Legacy enrollment, attendance, examination, invoice, and payment records retain their identifiers. The migration archives exact legacy demo accounts and catalog entries. An email collision after case normalization prevents migration so that a database administrator can reconcile the affected accounts.

Older class-level labels are retained through the curriculum API. Academic years and semesters use real dates. Existing classes without a dated semester appear as legacy classes. Create dated classes for new placements. Bulk promotion can use the final roster of a prior semester. The effective date belongs to the destination enrollment, and the previous enrollment ends immediately before that date.

SMTP credentials enable password-reset delivery. A Google OAuth client ID enables Google sign-in. Set the optional Google Workspace domain if the school restricts its users to that domain. Configure `FEE_PAYMENT_INSTRUCTIONS` for the school's bank or mobile transfer instructions. The payment workflow verifies a full invoice against a submitted transfer reference.

## Verification

- Backend from `backend` with `go vet ./...`, `go test ./...`, and `go build ./cmd/server`.
- PostgreSQL integration tests with `ERP_TEST_DATABASE_URL`. Use a disposable PostgreSQL database whose test role can create schemas. The authentication integration test also uses `SCHOOL_AUTH_TEST_DATABASE_URL`, which must point to a disposable database because the test creates accounts there.
- Frontend from `frontend` with `npm ci` and `npm run build`.
