# School Management System - Viva Guide

## Architecture
- **Backend:** Go (Golang) using Chi router for RESTful APIs and `pgx` for PostgreSQL interaction.
- **Frontend:** React with Tailwind CSS and Vite.
- **Database:** PostgreSQL.
- **Docker:** Containerized for easy deployment with `docker-compose`.

## API Flow
1. **Authentication:** User registers or logs in via `/api/auth/register` or `/api/auth/login`, receiving a JWT.
2. **Authorization:** JWT is sent in the `Authorization: Bearer <token>` header for protected routes.
3. **Data Management:** API handlers validate requests, call service layer for business logic, and use repository layer for SQL operations.

## Database Security
- Passwords are hashed using `bcrypt` (cost 12).
- Never stored in plaintext.

## JWT Security
- JWTs are signed with a server-side secret (`JWT_SECRET`).
- Contains user ID, role, and expiry time.

## Docker
- `docker-compose.yml` orchestrates `db`, `backend`, and `frontend` services.
- Database persists in a volume.
- Backend and frontend are built using multi-stage Dockerfiles.
