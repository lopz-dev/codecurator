# CodeCurator

An automated code grading platform for academic use. Teachers create classes and post programming problems; students submit source code that is automatically compiled, executed in an isolated sandbox, and graded against a predefined test suite.

Originally developed by Doc Allan Sioson of Ateneo de Naga University.

---

## Features

### For Teachers
- Create and manage classes with a class password for student enrollment
- Post programming problems with descriptions, constraints, deadlines, and per-language time/memory limits
- Define test cases (public and hidden) versioned per problem — roll back to any previous version or create new ones
- View per-problem leaderboard and all student submissions with submitted code
- Class dashboard with student count, submission stats, and pass rates per problem
- Manage enrolled students

### For Students
- Join classes via class password
- Submit code in supported languages (Python, C, C++, Java)
- Real-time submission status with per-test-case results
- View personal submission history with submitted code and results
- Per-problem leaderboard showing rank among classmates
- Personal stats: submissions made, tests passed, current rank

### For Admins (Superadmin)
- Dashboard with platform-wide stats: users by role, submissions by status, class and problem counts
- Manage all users: create, deactivate, change roles
- View and delete any class
- Configure platform-wide settings (key/value config store)

### Execution Engine
- Code runs in isolated Docker containers (Docker-out-of-Docker)
- No network access inside sandbox containers
- Per-language configurable time and memory limits
- Supported languages: Python 3.11, C (GCC 13), C++ (GCC 13), Java
- Generic judge verdicts: Accepted, Wrong Answer, Time Limit Exceeded, Memory Limit Exceeded, Runtime Error, Compile Error, Output Limit Exceeded

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, TanStack Query v5, Zustand, React Router v6 |
| Backend | Python 3.11, FastAPI, SQLAlchemy 2.x (async), Alembic, Pydantic v2 |
| Database | PostgreSQL 15 |
| Auth | Custom JWT (access + refresh tokens, httpOnly cookies) |
| Sandbox | Docker-out-of-Docker (language containers pulled on demand) |
| Infrastructure | Docker Compose (dev), Kubernetes + Kustomize (prod) |

---

## Project Structure

```
codecurator/
├── frontend/               # React SPA
│   └── src/
│       ├── components/     # Reusable UI (common/ + features/)
│       ├── pages/          # Route-level page components
│       ├── services/       # Axios API wrappers
│       ├── store/          # Zustand auth store
│       └── utils/          # Shared helpers
│
├── backend/                # FastAPI application
│   └── app/
│       ├── api/v1/         # Route handlers
│       ├── auth/           # JWT tokens, middleware, security
│       ├── db/             # Session factory, base model, seed
│       ├── models/         # SQLAlchemy ORM models
│       ├── schemas/        # Pydantic request/response schemas
│       └── services/       # Business logic + execution engine
│
└── infra/
    ├── docker/             # Dockerfiles + nginx config
    ├── docker-compose.yml  # Local dev orchestration
    └── k8s/                # Kubernetes manifests (base + overlays)
```

---

## Running Locally

### Prerequisites

| Tool | Version |
|---|---|
| Docker | ≥ 25.x (with Docker socket access) |
| Docker Compose | ≥ 2.x |
| Node.js | ≥ 20.x (only needed for running frontend outside Docker) |
| Python | ≥ 3.11 (only needed for running backend outside Docker) |

### Quick Start (Docker Compose)

```bash
# 1. Clone the repo
git clone <repo-url> && cd codecurator

# 2. Create backend environment file
cp backend/.env.example backend/.env
# Edit backend/.env if needed (defaults work for local dev)

# 3. Build and start all services
docker compose -f infra/docker-compose.yml up --build

# 4. Apply database migrations (first time only)
docker compose -f infra/docker-compose.yml exec backend alembic upgrade head

# 5. Seed initial data (first time only)
docker compose -f infra/docker-compose.yml exec backend python -m app.db.seed
```

The frontend dev server (with hot reload) will be available at **http://localhost:5173**.  
The backend API is available at **http://localhost:8000**.

### Default Credentials (from seed)

| Role | Email | Password |
|---|---|---|
| Superadmin | admin@example.com | admin123 |
| Teacher | teacher@example.com | teacher123 |
| Student | student@example.com | student123 |

### Environment Variables

**`backend/.env`**
```env
DATABASE_URL=postgresql+asyncpg://codecurator:codecurator@db:5432/codecurator_dev
SECRET_KEY=change-me-in-production
ACCESS_TOKEN_EXPIRE_MINUTES=60
REFRESH_TOKEN_EXPIRE_DAYS=7
CORS_ORIGINS=http://localhost:5173
```

**`frontend/.env.local`** (optional, Vite proxy handles API routing by default)
```env
VITE_API_BASE_URL=http://localhost:8000/api/v1
```

---

## API Overview

All API endpoints are prefixed with `/api/v1`.

| Resource | Endpoints |
|---|---|
| Auth | `POST /auth/login`, `POST /auth/logout`, `POST /auth/refresh` |
| Users | `GET /users/me`, `PATCH /users/me` |
| Classes | `GET/POST /classes`, `GET/PATCH /classes/:id`, `POST /classes/:id/enroll` |
| Problems | `GET/POST /problems` (scoped to class), `GET/PATCH /problems/:id` |
| Test Cases | `GET/POST /problems/:id/test-cases`, `POST /problems/:id/test-case-versions/:vid/activate` |
| Submissions | `POST /problems/:id/submissions`, `GET /problems/:id/submissions`, `GET /submissions/:id` |
| Leaderboard | `GET /classes/:id/leaderboard`, `GET /problems/:id/leaderboard` |
| Admin | `GET /admin/stats`, `GET/POST /admin/users`, `GET/DELETE /admin/classes`, `GET/PUT /admin/config` |

Full interactive API docs available at **http://localhost:8000/docs** when the backend is running.

---

## Development

### Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

# Run dev server
uvicorn app.main:app --reload

# Run tests
pytest

# Lint / format
ruff check . && ruff format .

# Generate a new migration after model changes
alembic revision --autogenerate -m "description"
alembic upgrade head
```

### Frontend

```bash
cd frontend
npm install
npm run dev       # http://localhost:5173
npm run build     # production build
npm run lint
npm run test
```

### Adding a New Language

1. Add an entry to `LANGUAGE_CONFIGS` in `backend/app/services/execution/sandbox.py`
2. Add the language to the `Language` enum in `backend/app/models/problem.py`
3. Create an Alembic migration to update the enum in PostgreSQL

---

## Architecture Notes

### Authentication Flow

```
Login → backend issues access token (60 min) + refresh token (7 days)
      → both stored as httpOnly cookies
      → frontend sends cookies automatically with every request
      → on 401, frontend attempts silent refresh before redirecting to login
```

### Submission Execution Flow

```
Student submits code
  → stored in DB with status=pending
  → background task starts
  → docker pull (if image not cached)
  → for each test case:
      docker create → docker cp code → docker start (stdin piped)
      → capture stdout/stderr, compare to expected output
      → store SubmissionResult
  → update Submission status=done / error
  → frontend polls until complete
```

### Test Case Versioning

Each "Save" on the test case editor creates a new immutable version. The highest version number is the current active version used for grading. A teacher can roll back to any previous version by clicking "Use This Version", which duplicates it as a new (latest) version.
