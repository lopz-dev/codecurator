# SPEC.md — CodeCurator

Specification for the CodeCurator web app. Originally developed by Doc Allan Sioson of Ateneo de Naga University.

---

## 1. Purpose

CodeCurator automates code grading for programming courses. Teachers define problems with hidden test cases; students submit source code that is compiled and evaluated automatically against those test cases.

---

## 2. Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React.js (Vite), React Router v6, TanStack Query |
| Backend | Python, FastAPI (async) |
| Database | PostgreSQL 15+ |
| ORM / Migrations | SQLAlchemy 2.x, Alembic |
| Auth | Custom JWT module (access + refresh tokens, httpOnly cookies) |
| Code Execution | Sandboxed Docker containers (one per submission) |
| Infra | Docker Compose (dev), Kubernetes + Kustomize (prod) |
| Reverse Proxy | Nginx |

---

## 3. User Roles

| Role | Description |
|------|-------------|
| Superadmin | Full platform access — manages users (teachers and students), classes, problems, and global platform configuration |
| Teacher | Creates and manages classes, posts problems, defines test cases, views all grades and the leaderboard |
| Student | Joins classes, submits code for problems, views own results and class leaderboard |

---

## 4. Core Features

### 4.1 Classes

- Teachers create classes with a name and description.
- Each class has a **class ID** and a **class password** that students use to self-enroll.
- Teachers can also add students directly via a user lookup (by name or email).
- Teachers can remove students or archive a class.

### 4.2 Problems

- Teachers post problems inside a class. Each problem has:
  - Title, description, and constraints
  - Deadline (date + time)
  - Supported language(s) for submission (subset of: Python, C, C++, Java)
  - Per-problem **timeout** (applied to each test case execution)
  - Per-problem **memory limit** (overrides the global default; see §5)
  - Optional **submission limit** per student (no default cap — teacher sets if desired)
- Each problem has one or more **test cases** (stdin input → expected stdout output).
- **Visibility:** 1–2 test cases are marked public and shown to students as examples. The rest are hidden and only used for grading.
- Teachers can add, edit, reorder, and delete test cases at any time. Doing so creates a new **test case version**; existing submissions are retained but not re-evaluated against the new version (see §4.4).
- **Problem reuse:** Teachers can copy an existing problem (from any of their classes) into another class as a starting point. The copy is independent — changes to one do not affect the other. By default, the copy starts with **no test cases**; teachers can optionally carry over the original test cases (imported as version 1 on the new problem).

### 4.3 Submissions

- Students paste or upload source code and select the language.
- On submission, the system:
  1. Compiles the code (if applicable) inside a sandboxed container.
  2. Runs it against every test case (both public and hidden).
  3. Records pass/fail and runtime (ms) per test case.
  4. Computes a score and persists the result.
- Multiple submissions are allowed up to the per-problem limit set by the teacher (no platform-wide cap). The **best submission** (see §4.4) is used for grading and the leaderboard.
- Students can view their own submission history and per-test-case feedback for public test cases. Hidden test case results show only pass/fail — not expected output.
- Each submission records the **test case version** it was evaluated against. Submissions against outdated versions are retained for history but not counted for grading or the leaderboard.
- Students receive a **notification** when a new test case version is published on a problem they have submitted to (see §4.6).

### 4.4 Grading

- A submission is **fully correct** only if **all** test cases pass.
- The **best submission** is the one with the fastest total runtime across all test cases, among submissions that passed all test cases. If no submission passes all test cases, the best is the one with the most test cases passed.
- **Late penalty:** 1 point deducted per **weekday** after the deadline (weekends are excluded from the count). Penalties are applied to the problem's base score before recording the final grade.
- **Test case versioning:** When a teacher modifies test cases, the current snapshot is saved as a new version. Existing submissions are pinned to the version they ran against and will not be invalidated, but only submissions on the **latest version** are eligible for grading and the leaderboard.

### 4.5 Leaderboard

- Each class has a leaderboard visible to all class members and the teacher.
- **Ranking criteria (in order):**
  1. Most problems fully solved (all test cases passed)
  2. Fastest cumulative runtime across all solved problems
- Teachers can toggle **anonymity mode**: display student usernames or mask names (e.g., "Student #4").
- Teachers can also control **leaderboard visibility**: the leaderboard can be hidden from students until the deadline passes, or made visible at any time during the problem period.

### 4.6 Notifications

- The platform has an in-app notification system. Notifications are surfaced in the UI (bell icon / notification feed).
- **Trigger events:**
  | Event | Recipient |
  |-------|-----------|
  | New test case version published on a problem | Students who have submitted to that problem |
  | Submission graded (done/error) | Submitting student |
  | Student joins a class | Teacher of that class |
  | Problem deadline approaching (configurable lead time; default: 24h before) | Enrolled students with no passing submission |
- In-app only. Email delivery is out of scope for the MVP.

### 4.7 Superadmin Controls

The Superadmin has a dedicated management UI (`/admin`) with the following capabilities:

- **Users:** View, create, edit, and deactivate any user account (teachers or students); assign/change roles.
- **Classes:** View all classes across all teachers; archive or delete classes.
- **Problems:** View and edit any problem on the platform.
- **Platform Config:** Set and update global variables, including:
  - Default memory limit per submission container (default: 2 GB)
  - Default submission timeout fallback
  - Any other feature flags or global settings

---

## 5. Automated Code Execution

| Attribute | Detail |
|-----------|--------|
| Execution environment | Ephemeral Docker container per submission |
| Supported languages | Python 3, C (gcc), C++ (g++), Java |
| Timeout | Configurable per problem by the teacher |
| Memory limit | Per-problem setting (teacher); global default is **2 GB RAM**, set by Superadmin in platform config |
| Sandboxing | No network access, no filesystem writes outside `/tmp`, non-root user, seccomp profile |
| Compilation errors | Treated as a failed run; error output returned to student |
| Runtime errors | Treated as failed test case; stderr captured for feedback |

---

## 6. Data Model (High Level)

| Entity | Key Fields |
|--------|-----------|
| **User** | id (UUID), role (superadmin/teacher/student), name, email, password_hash, created_at |
| **Class** | id (UUID), teacher_id → User, name, description, class_password, is_archived, created_at |
| **Enrollment** | id, class_id → Class, student_id → User, enrolled_at |
| **Problem** | id (UUID), class_id → Class, title, description, constraints, deadline, timeout_ms, memory_limit_mb, allowed_languages[], submission_limit (nullable), leaderboard_visible_before_deadline, is_published |
| **TestCaseVersion** | id (UUID), problem_id → Problem, version_number, created_at |
| **TestCase** | id (UUID), version_id → TestCaseVersion, input, expected_output, is_public, order_index |
| **Submission** | id (UUID), problem_id → Problem, student_id → User, language, code, submitted_at, status (pending/running/done/error), test_case_version_id → TestCaseVersion, is_best |
| **SubmissionResult** | id (UUID), submission_id → Submission, test_case_id → TestCase, passed, actual_output, runtime_ms, error_output |
| **Grade** | id, submission_id → Submission (best, latest version only), student_id → User, problem_id → Problem, raw_score, late_penalty, final_score |
| **PlatformConfig** | key, value — global settings (e.g., default_memory_limit_mb = 2048) managed by Superadmin |
| **Notification** | id (UUID), user_id → User, type, message, related_entity_id, is_read, created_at |

---

## 7. UI / Pages

| Route | Role | Description |
|-------|------|-------------|
| `/login` | All | Login page |
| `/dashboard` | Teacher / Student | Home — list of joined/created classes |
| `/admin` | Superadmin | Platform management (users, teachers, classes, problems, global config) |
| `/classes/new` | Teacher | Create a class |
| `/classes/:id` | Teacher | Class detail — students, problems, grades overview |
| `/classes/:id/leaderboard` | Teacher / Student | Class leaderboard |
| `/classes/:id/problems/new` | Teacher | Create a problem |
| `/problems/:id` | Teacher | Problem management — edit, test cases, submissions |
| `/problems/:id` | Student | Problem view — description, public test cases, submission form |
| `/problems/:id/submissions` | Student | Own submission history + results |
| `/join` | Student | Join a class via class ID + password |

---

## 8. Non-Functional Requirements

| Attribute | Target |
|-----------|--------|
| Auth | Custom JWT (access: 60 min, refresh: 7 days, rotated on use) |
| Token storage | httpOnly cookies — never localStorage |
| API versioning | `/api/v1/` prefix |
| Code execution isolation | Per-submission ephemeral container, no network, non-root |
| Availability | <!-- TODO: define SLA --> |
| Concurrent submissions | <!-- TODO: define queue/worker capacity --> |
| Execution latency (p95) | <!-- TODO: define target --> |

---

## 9. Out of Scope

- Plagiarism / similarity detection between submissions
- Real-time collaborative editing
- External LMS integrations (e.g., Canvas, Moodle)
- AI-generated hints or feedback
- Mobile native apps

---

## 10. Open Questions

No open questions at this time. This spec reflects the full MVP scope.
