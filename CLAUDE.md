# CLAUDE.md

This file provides guidance to Claude Code when working in this repository.

## Project Overview

CodeCurator is a web app for automated code grading. Teachers create classes and post programming problems; students submit source code that is automatically tested against a predefined answer set.

## Tech Stack

<!-- TODO: Fill in your stack -->
- **Frontend:** React.JS
- **Backend:** Python
- **Database:** PostgreSQL
- **Auth:** Custom Authentication Module
- **Hosting/Infra:** Docker, Kubernetes

## Project Structure
```
codecurator/
├── frontend/                     # React.js application
│   ├── public/
│   ├── src/
│   │   ├── assets/               # Static assets (images, fonts, icons)
│   │   ├── components/           # Reusable UI components
│   │   │   ├── common/           # Shared atoms (Button, Input, Modal, etc.)
│   │   │   └── features/         # Feature-specific components
│   │   ├── hooks/                # Custom React hooks
│   │   ├── pages/                # Route-level page components
│   │   ├── services/             # API call wrappers (axios/fetch)
│   │   ├── store/                # Global state (Zustand / Redux / Context)
│   │   ├── styles/               # Global CSS / Tailwind config / theme tokens
│   │   ├── utils/                # Pure helper functions
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.local
│   ├── package.json
│   └── vite.config.js            # or next.config.js if using Next.js
│
├── backend/                      # Python application
│   ├── app/
│   │   ├── api/                  # Route handlers / controllers
│   │   │   └── v1/               # API versioning
│   │   ├── core/                 # Config, settings, lifespan events
│   │   ├── db/                   # DB engine, session factory, base model
│   │   ├── models/               # SQLAlchemy ORM models
│   │   ├── schemas/              # Pydantic request/response schemas
│   │   ├── services/             # Business logic layer
│   │   ├── auth/                 # Custom auth module (see Auth section)
│   │   ├── middleware/           # CORS, logging, error handling
│   │   └── main.py               # App entry point
│   ├── migrations/               # Alembic migration files
│   ├── tests/
│   │   ├── unit/
│   │   └── integration/
│   ├── .env
│   ├── pyproject.toml
│   └── requirements.txt
│
├── infra/                        # Infrastructure as Code
│   ├── docker/
│   │   ├── frontend.Dockerfile
│   │   ├── backend.Dockerfile
│   │   └── nginx.conf
│   ├── k8s/                      # Kubernetes manifests
│   │   ├── base/
│   │   │   ├── deployment.yaml
│   │   │   ├── service.yaml
│   │   │   ├── configmap.yaml
│   │   │   └── secret.yaml
│   │   └── overlays/
│   │       ├── dev/
│   │       └── prod/
│   └── docker-compose.yml        # Local dev orchestration
│
├── .github/
│   └── workflows/                # CI/CD pipelines
├── .gitignore
├── CLAUDE.md                     # ← You are here
└── README.md
```

## Development Setup

### Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| Node.js | ≥ 20.x | Frontend runtime |
| Python | ≥ 3.11 | Backend runtime |
| Docker | ≥ 25.x | Containerization |
| kubectl | ≥ 1.29 | Kubernetes CLI |
| psql | ≥ 15 | PostgreSQL client |

### First-Time Setup

```bash
# 1. Clone the repository
git clone <repo-url> && cd project-root

# 2. Start all services via Docker Compose (recommended for local dev)
docker-compose up --build

# 3. Apply database migrations
docker-compose exec backend alembic upgrade head

# 4. Seed development data (if seed script exists)
docker-compose exec backend python -m app.db.seed
```

### Manual Setup (without Docker)

```bash
# --- Frontend ---
cd frontend
cp .env.local.example .env.local   # Fill in VITE_API_URL etc.
npm install
npm run dev                         # Runs on http://localhost:5173

# --- Backend ---
cd backend
python -m venv .venv
source .venv/bin/activate           # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                # Fill in DATABASE_URL, SECRET_KEY, etc.
uvicorn app.main:app --reload       # Runs on http://localhost:8000

# --- PostgreSQL (local) ---
createdb myapp_dev
alembic upgrade head
```

### Environment Variables

**frontend/.env.local**
```
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_APP_ENV=development
```

**backend/.env**
```
DATABASE_URL=postgresql+asyncpg://user:password@localhost:5432/myapp_dev
SECRET_KEY=change-me-in-production
ACCESS_TOKEN_EXPIRE_MINUTES=60
REFRESH_TOKEN_EXPIRE_DAYS=7
CORS_ORIGINS=http://localhost:5173
```

---
## 🛠️ Common Commands

### Frontend

```bash
npm run dev          # Start dev server
npm run build        # Production build
npm run preview      # Preview production build locally
npm run lint         # ESLint check
npm run lint:fix     # Auto-fix lint issues
npm run test         # Run Vitest unit tests
npm run test:e2e     # Run Playwright E2E tests
```

### Backend

```bash
uvicorn app.main:app --reload            # Dev server with hot reload
pytest                                   # Run all tests (needs PostgreSQL; the DATABASE_URL database name must end in _test)
pytest tests/unit/ -v                    # Unit tests only
pytest --cov=app --cov-report=html       # Coverage report

alembic revision --autogenerate -m "msg" # Generate new migration
alembic upgrade head                     # Apply all migrations
alembic downgrade -1                     # Roll back one migration
alembic history                          # View migration history

ruff check .                             # Linting
ruff format .                            # Formatting
mypy app/                                # Type checking
```

### Docker

```bash
docker-compose up --build                # Build and start all services
docker-compose up -d                     # Start in detached mode
docker-compose down                      # Stop all services
docker-compose logs -f backend           # Stream backend logs
docker-compose exec backend bash         # Shell into backend container
docker-compose exec db psql -U user myapp_dev  # PostgreSQL shell
```

### Kubernetes

```bash
kubectl apply -k infra/k8s/overlays/dev/       # Deploy to dev
kubectl apply -k infra/k8s/overlays/prod/      # Deploy to prod
kubectl get pods -n myapp                       # List pods
kubectl logs -f deployment/backend -n myapp     # Stream backend logs
kubectl rollout restart deployment/backend      # Rolling restart
kubectl exec -it <pod> -n myapp -- bash         # Shell into pod
```

---
## 🏗️ Architecture Notes

### Request Lifecycle

```
Browser → Nginx (reverse proxy)
       → React SPA (static)
       → Backend API (Python/FastAPI)
           → Auth Middleware (validates JWT)
           → Route Handler
           → Service Layer (business logic)
           → ORM / Raw SQL
           → PostgreSQL
```

### Frontend Architecture

- **Routing:** React Router v6 with lazy-loaded routes for code splitting.
- **State:** Server state via React Query (TanStack Query); UI state via Zustand.
- **API Layer:** All HTTP calls live in `src/services/`. Components never call `fetch` directly.
- **Component model:** Favor small, single-responsibility components. Pages compose feature components; feature components compose common components.

### Backend Architecture

- **Framework:** FastAPI with async/await throughout.
- **Layering:** Routes → Services → Models. Routes only handle HTTP concerns. Business logic belongs exclusively in Services.
- **ORM:** SQLAlchemy 2.x with async sessions. Migrations managed by Alembic.
- **Dependency Injection:** Use FastAPI's `Depends()` for DB sessions, current user, and shared services.

### Authentication Module

The auth system is custom-built — do **not** swap it for a third-party library without discussion.

| Component | Location | Responsibility |
|-----------|----------|---------------|
| Token issuance | `backend/app/auth/tokens.py` | JWT creation (access + refresh) |
| Password hashing | `backend/app/auth/security.py` | bcrypt via passlib |
| Auth middleware | `backend/app/auth/middleware.py` | Validates Bearer token on protected routes |
| Refresh flow | `backend/app/api/v1/auth.py` | `/auth/refresh` endpoint |
| Frontend guard | `frontend/src/hooks/useAuth.js` | Redirects unauthenticated users |
| Token storage | `frontend/src/services/auth.js` | Stored in httpOnly cookie (not localStorage) |

Access tokens expire in 60 minutes. Refresh tokens expire in 7 days and are rotated on each use.

### Database

- **PostgreSQL 15+** — use UUIDs (not serial integers) as primary keys.
- All models inherit from `Base` in `backend/app/db/base.py`.
- Schema changes **must** go through Alembic migrations — never alter tables manually.
- Use database-level constraints (NOT NULL, FK, UNIQUE) in addition to Pydantic validation.

### Infrastructure

- Local development uses **Docker Compose** with all services networked together.
- Production uses **Kubernetes** with Kustomize overlays for environment-specific config.
- Secrets are **never** committed. Use Kubernetes Secrets or a secrets manager in prod.
- Nginx handles SSL termination, static file serving, and proxying to the backend.
---

## 🔑 Key Conventions

### General

- Branch naming: `feat/`, `fix/`, `chore/`, `refactor/` prefixes (e.g., `feat/user-profile`).
- Commit style: Conventional Commits (`feat: add login endpoint`).
- All PRs require passing CI (lint + tests) before merge.

### Frontend

- File naming: **PascalCase** for components (`UserCard.jsx`), **camelCase** for everything else.
- One component per file. No default exports for non-component modules.
- Co-locate component styles, tests, and stories next to the component file.
- Avoid `useEffect` for data fetching — use React Query instead.
- All user-facing strings should be ready for i18n (wrap in translation helpers from the start).

### Backend

- File naming: **snake_case** everywhere.
- All route functions must be `async`.
- Pydantic schemas validate all inputs and outputs — never trust raw request data.
- Use `Optional[X]` only when `None` is a meaningful business value, not as a shortcut.
- Log using the structured logger in `app/core/logging.py` — not `print()`.
- All service functions must have type annotations.

### Database / Migrations

- Migration files are auto-generated but **always reviewed manually** before applying.
- Never use `alembic downgrade` in production without a rollback plan.
- Add an index for every foreign key and every column used in a `WHERE` clause.

### Docker / K8s

- Images are built from the `infra/docker/` Dockerfiles — do not modify `docker-compose.yml` to build inline.
- ConfigMaps store non-sensitive config; Kubernetes Secrets store credentials.
- Resource `requests` and `limits` must be defined on every container in K8s manifests.

---

## 🚫 What Not To Do

### Security

- ❌ Never store tokens in `localStorage` — use httpOnly cookies.
- ❌ Never expose `SECRET_KEY`, DB credentials, or any secret in code or git history.
- ❌ Never disable CORS globally (`allow_origins=["*"]`) in production.
- ❌ Never construct raw SQL strings with f-strings — use parameterized queries or ORM.
- ❌ Never return raw exception tracebacks in API responses.

### Frontend

- ❌ Don't call the API directly from components — use the services layer.
- ❌ Don't use `any` in TypeScript (if TS is added) — define proper types.
- ❌ Don't mutate state directly — always use setters or immutable patterns.
- ❌ Don't add business logic to page components — extract to hooks or services.
- ❌ Don't import from `../../../` more than 2 levels deep — use path aliases.

### Backend

- ❌ Don't put business logic in route handlers — it belongs in services.
- ❌ Don't use synchronous blocking calls (`requests`, `time.sleep`) in async functions.
- ❌ Don't skip migrations and alter the DB schema manually.
- ❌ Don't import models into schemas or schemas into models — keep layers separate.
- ❌ Don't catch bare `except Exception` without logging and re-raising appropriately.

### Auth

- ❌ Don't modify the token signing algorithm or secret rotation logic without a full security review.
- ❌ Don't bypass the auth middleware with a "temporary" workaround — fix it properly.
- ❌ Don't log full JWT tokens or passwords, even at DEBUG level.

### Infrastructure

- ❌ Don't use `latest` image tags in Kubernetes manifests — always pin to a specific digest or semver tag.
- ❌ Don't run containers as root — use a non-root user in all Dockerfiles.
- ❌ Don't commit `.env` files — only commit `.env.example` with placeholder values.
- ❌ Don't manually edit resources in a running cluster — all changes go through manifests + `kubectl apply`.

---

## 📌 Quick Reference

| Thing | Where |
|-------|-------|
| Add a new API endpoint | `backend/app/api/v1/` + register in router |
| Add a new page | `frontend/src/pages/` + add route in `App.jsx` |
| Add a DB column | Create Alembic migration, update model + schema |
| Change auth behavior | `backend/app/auth/` — review all files in module |
| Add a K8s env variable | `infra/k8s/base/configmap.yaml` or `secret.yaml` |
| Debug DB queries | Set `SQLALCHEMY_ECHO=true` in `.env` |
| Run just one test | `pytest tests/unit/test_foo.py::test_bar -v` |

---
