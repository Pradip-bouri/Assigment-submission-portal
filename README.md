# University Assignment Submission Portal (MERN)

A production-quality full-stack Assignment Submission Portal built for a university software engineering course using MongoDB, Express.js, React (Vite), and Node.js.

## Features
- **Authentication & RBAC**: JWT access tokens + rotating `httpOnly` refresh cookies, bcrypt password hashing, 5-attempt account lockout, password reset flow, and role-based access (`admin`, `teacher`, `student`).
- **Courses & Enrollment**: Teachers create courses with unique join codes, invite students by email, post sanitized announcements, and archive courses with student notifications.
- **Assignments**: Rich-text instructions, reference attachments, draft vs. published workflow, configurable allowed file types and sizes, late policies (`allowed`, `penalty`, `blocked`), optional grading rubrics, and edit/delete safeguards when submissions exist.
- **Submissions & File Security**: Drag-and-drop multi-file uploads with progress bar, magic-byte real MIME validation (`file-type`), full version history, automatic late flagging, confirmation receipts, plagiarism-check stub hook, and private authorized preview/download (never served statically).
- **Grading & Exports**: Filterable/searchable submissions table (`submitted`, `late`, `not_submitted`, `graded`), inline PDF/image preview, bulk ZIP download (`archiver`), rubric scoring + feedback, publish toggle, formula-safe CSV grade export, and immutable `AuditLog`.
- **Notifications & Dashboards**: Real-time Socket.io + polling notification bell, Nodemailer email transport (mock in dev), `node-cron` 24-hour deadline reminder job, and role-specific dashboards with Recharts visualizations.
- **UI/UX**: Mobile-first responsive layout, dark/light mode, loading skeletons, empty states, and accessible controls.

## Tech Stack
- **Backend**: Node.js, Express 4, MongoDB + Mongoose, Zod, Multer, `file-type`, Socket.io, Nodemailer, `node-cron`, `archiver`, `swagger-ui-express`
- **Frontend**: React 18 (Vite), React Router 6, Tailwind CSS, TanStack Query, Axios, React Hook Form + Zod, Recharts, Lucide Icons
- **Testing**: Jest + Supertest + `mongodb-memory-server` (server), Vitest + React Testing Library (client), Playwright (E2E)

## Getting Started

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure MongoDB Atlas & Environment
Copy `.env.example` to `.env` in the repository root and update `MONGO_URI` with your MongoDB Atlas connection string:
```bash
cp .env.example .env
```
1. In **MongoDB Atlas**, create a cluster, add a database user (username + password), and whitelist your IP (or `0.0.0.0/0` for dev) under **Network Access**.
2. Copy your Atlas SRV connection string (`mongodb+srv://...`) and replace `MONGO_URI` in `.env` (include the database name `assignment_portal` before `?`, e.g. `mongodb+srv://user:pass@cluster0.xxxx.mongodb.net/assignment_portal?retryWrites=true&w=majority`).

| Variable | Description | Default |
| :--- | :--- | :--- |
| `PORT` | Express API port | `5000` |
| `MONGO_URI` | MongoDB Atlas connection string | `mongodb+srv://<username>:<password>@...` |
| `JWT_ACCESS_SECRET` | Secret for short-lived access JWTs | *(dev secret)* |
| `JWT_REFRESH_SECRET` | Secret for `httpOnly` refresh JWTs | *(dev secret)* |
| `CLIENT_URL` | Whitelisted CORS origin | `http://localhost:5173` |
| `UPLOAD_DIR` | Private local upload directory | `./uploads` |
| `MAX_UPLOAD_MB` | Maximum single upload file size (MB) | `25` |
| `SMTP_HOST` | Optional SMTP host (empty = console mock in dev) | *(empty)* |
| `DEV_IN_MEMORY_FALLBACK` | Optional offline in-memory MongoDB fallback in dev | `false` |

### 3. Seed Sample Data
```bash
npm run seed
```
Seeds **1 Admin, 2 Teachers, 10 Students, 3 Courses, 4 Assignments, and sample Submissions/Grades** into your MongoDB Atlas database.

### 4. Run Development Servers
```bash
npm run dev
```
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:5000/api/v1
- **Swagger UI**: http://localhost:5000/api/docs

## Demo Credentials
All seeded accounts share the password `Password123!`:

| Role | Email | Notes |
| :--- | :--- | :--- |
| **Admin** | `admin@uniportal.edu` | User & role administration, audit logs |
| **Teacher** | `vikram.rao@uniportal.edu` | Teaches CS301 & CS302 |
| **Teacher** | `meera.nair@uniportal.edu` | Teaches SE305 |
| **Student** | `student01@uniportal.edu` – `student10@uniportal.edu` | Enrolled across sample courses |

## Available Scripts
- `npm run install:all` — Install root, server, and client dependencies
- `npm run dev` — Start Express server and Vite client concurrently
- `npm run seed` — Populate database with sample academic data
- `npm test` — Run backend (Jest) and frontend (Vitest) test suites
- `npm run test:server` — Run backend Jest + Supertest suite with coverage
- `npm run test:client` — Run frontend Vitest unit tests
- `npm --prefix client run test:e2e` — Run Playwright end-to-end tests
- `npm run lint` — Run ESLint across server and client

## Folder Structure
```text
├── client/                 # React + Vite SPA
│   ├── e2e/                # Playwright E2E specs
│   └── src/
│       ├── api/            # Axios client & domain endpoints
│       ├── components/     # Layout, common, submissions UI
│       ├── context/        # Auth & Theme providers
│       ├── pages/          # Role pages (auth, dashboard, courses, assignments, admin)
│       └── tests/          # Vitest + RTL tests
├── server/                 # Node.js + Express REST API
│   ├── uploads/            # Private file storage (never publicly served)
│   └── src/
│       ├── config/         # Env, DB, Swagger OpenAPI spec
│       ├── controllers/    # Thin HTTP handlers
│       ├── jobs/           # node-cron 24h deadline reminders
│       ├── middleware/     # Auth, RBAC, Zod validate, Multer, rate-limit, error handler
│       ├── models/         # Mongoose schemas & indexes
│       ├── routes/v1/      # Versioned REST routes
│       ├── seeds/          # Seed script
│       ├── services/       # Business logic, storage, email, plagiarism stub
│       ├── tests/          # Jest + Supertest integration & security tests
│       └── validators/     # Zod input schemas
└── docs/                   # SRS, Mermaid diagrams, test plan, Postman collection
```
