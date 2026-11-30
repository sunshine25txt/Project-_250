# Windows Setup Guide for School Management System

**Purpose:** Step-by-step guide to run the School Management System on Windows 11 using Docker Desktop  
**Target Audience:** Beginners with no Docker experience  
**Tested on:** Windows 11 Home (2026)  

---

## 📋 Prerequisites

1. **Windows 11 Home** (Pro also works)
2. **Docker Desktop** - [Download here](https://www.docker.com/products/docker-desktop)
3. **VS Code** - [Download here](https://code.visualstudio.com/)
4. **Git** (optional) - [Download here](https://git-scm.com/download/win)

> ⚠️ **Warning:** Do NOT use Git Bash or PowerShell inside Docker containers. Use Windows PowerShell.

---

## 🚀 Step-by-Step Setup

### 1. Install Docker Desktop
1. Download Docker Desktop from the official site
2. Run the installer
3. Follow the setup wizard (uses WSL 2 backend)
4. Open Docker Desktop and wait for it to say "Docker is running"

> 💡 **Pro Tip:** If you see "Docker Desktop failed to start", restart your computer and try again.

---

### 2. Install WSL 2 (Windows Subsystem for Linux)
1. Open **Windows Features** (search for it)
2. Check "Windows Subsystem for Linux"
3. Click OK and restart your computer
4. After restart, open **Microsoft Store** and search for "Ubuntu"
5. Install Ubuntu 22.04 LTS (or latest)

> 💡 **Note:** Docker Desktop will install WSL 2 automatically if needed.

---

### 3. Open Project in VS Code
1. Open VS Code
2. Click **File > Open Folder**
3. Navigate to `D:\new_project (1)\new_project`
4. Select the folder and click **Select Folder**

---

### 5. Configure Environment Variables
1. Create a new file in the project root called `.env` (this is optional since docker-compose.yml has defaults)
2. Add these lines:
```powershell
# .env file (optional)
DB_PORT=5433
JWT_SECRET=school_mgmt_secret_key_change_in_production_2026
```
3. Save the file

> 💡 **Note:** The docker-compose.yml already has default values, so this step is optional.

---

### 6. Start the Application
1. Open **PowerShell** in VS Code (View > Terminal > PowerShell)
2. Navigate to the project root:
```powershell
cd "D:\new_project (1)\new_project"
```
3. Run:
```powershell
docker compose up --build
```
4. Wait 1-2 minutes for containers to build and start

> 💡 **Pro Tip:** The first time you run this, it may take 5-10 minutes to download Docker images.

---

### 7. Verify Containers Are Running
1. Open Docker Desktop app
2. You should see 4 containers running:
   - school_postgres
   - school_backend
   - school_frontend
   - school_adminer

---

### 8. Access the Application
1. Open your web browser (Chrome, Edge, or Firefox)
2. Go to: **http://localhost:3000**
3. You should see the landing page with demo login options

---

### 9. Stop Containers Safely
1. In PowerShell, run:
```powershell
docker compose down
```
2. Wait for containers to stop
3. Your database data is preserved in the `postgres_data` volume

> ❌ **NEVER run `docker compose down -v`** - this deletes your database!

---

### 10. Rebuild After Code Changes
1. If you modify backend code:
```powershell
docker compose up --build -d
```
2. If you modify frontend code:
```powershell
docker compose up --build -d
```

---

### 11. View Logs
1. In PowerShell:
```powershell
docker compose logs -f backend
```
2. Press Ctrl+C to stop the log stream

---

### 12. Common Issues & Fixes

| Issue | Solution |
|-------|----------|
| `docker: 'compose' is not a docker command` | You have an old Docker version. Update Docker Desktop. |
| "Cannot connect to the Docker daemon" | Make sure Docker Desktop is running (whale icon in system tray). |
| "Port 8080 already in use" | Stop any other application using port 8080 (e.g., XAMPP, IIS). |
| Frontend not loading | Run `docker compose down` then `docker compose up --build` again. |

---

### 13. Accessing Services

| Service | Access URL | Purpose |
|---------|------------|---------|
| Frontend | http://localhost:3000 | Main application UI |
| Backend API | http://localhost:8080/api/health | Health check endpoint |
| Adminer | http://localhost:8085 | PostgreSQL database browser |
| Docker Dashboard | Open Docker Desktop app | View container status |

---

### 14. Database Access (Optional)

1. Open **Docker Desktop**
2. Click on `school_postgres` container
3. Click **Terminal** button
4. Run:
```powershell
docker exec -it school_postgres psql -U postgres -d school_db
```
5. Run these commands:
```sql
\dt           -- List all tables
SELECT * FROM users LIMIT 5;
SELECT * FROM classes LIMIT 5;
```

---

## ✅ Success Checklist

- [ ] Docker Desktop is running (whale icon in system tray)
- [ ] All 4 containers are running in Docker Desktop
- [ ] You can access http://localhost:3000 in your browser
- [ ] You can log in with:
  - **Demo Admin**: admin@school.com / admin123
  - **Demo Teacher**: sarah.smith@school.com / teacher123
  - **Demo Student**: alex.morgan@school.com / student123
```

<system-reminder>
<total_tokens>14987355 tokens left</total_tokens>
</system-reminder>