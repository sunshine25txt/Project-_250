# Project-_250
#aditya
#suronjit
## System Architecture

The **School Management System** follows a containerized **3-tier client-server architecture** orchestrated via Docker Compose, separating the presentation, application, and data layers.

### High-Level Overview

```text
+-------------------+       HTTP / REST       +------------------------+       SQL       +--------------------+
|                   | ----------------------> |                        | --------------> |                    |
|  React Frontend   |                         |   Go Backend API       |                 |   PostgreSQL 16    |
|  (Vite + Nginx)   | <---------------------- |   (Clean Layered)      | <-------------- |   (school_db)      |
|  Port: 3000 -> 80 |       JSON + JWT        |   Port: 8080           |                 |   Port: 5433->5432 |
+-------------------+                         +------------------------+                 +--------------------+
                                                                                                  ^
                                                                                                  | (Optional)
                                                                                         +--------------------+
                                                                                         |  Adminer (Tools)   |
                                                                                         |  Port: 8085->8080  |
                                                                                         +--------------------+
```

### Architecture Layers

1. **Frontend (`frontend/`)**
   - Built with **React**, **Vite**, and **Tailwind CSS**, served in production via **Nginx** (`nginx.conf`).
   - Organized into:
     - `api/` — HTTP client & backend API integration
     - `context/` — Global state management (e.g., authentication/session)
     - `pages/` & `components/` — Role-based views and reusable UI components
   - Supports Google OAuth (`VITE_GOOGLE_CLIENT_ID`) and configurable fee payment instructions.

2. **Backend (`backend/`)**
   - Built with **Go** (`cmd/` entrypoint) following a **layered architecture** inside `internal/`:
     - `handler/` — HTTP request parsing, validation, and response formatting
     - `middleware/` — JWT authentication, CORS (`ALLOWED_ORIGINS`), and request guards
     - `service/` — Core business logic (auth, SMTP email notifications, school operations)
     - `repository/` — Database queries and persistence abstraction
     - `models/` — Domain entities and data structures
     - `database/` & `config/` — PostgreSQL connection setup and environment configuration

3. **Database & Tooling (`docker-compose.yml`)**
   - **PostgreSQL 16 (`postgres:16-alpine`)** with persistent volume storage (`postgres_data`) and health checks.
   - **Adminer** (optional `tools` profile on port `8085`) for database inspection.
