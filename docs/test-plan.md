# Test Plan & Verification Matrix

## 1. Test Strategy
- **Backend API & Integration (`Jest + Supertest + mongodb-memory-server`)**: Exercises real Express middleware, Zod validators, Mongoose schemas/indexes, Multer uploads, magic-byte verification, RBAC guards, audit logging, and cron sweeps.
- **Frontend Component & Form Tests (`Vitest + React Testing Library`)**: Validates form validation rules, role-based rendering, dashboard KPI display, submissions table actions, and student submission feedback views.
- **End-to-End Browser Tests (`Playwright + Chrome`)**: Exercises full-stack flows across live Express + Vite servers (`login -> dark mode -> course -> create assignment -> upload PDF -> grade & publish -> student verifies score`).

## 2. Test Case Table

| ID | Module | Test Scenario | Expected Result | Layer | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| TC-01 | Auth | Register student & fetch `/users/me` | 201 created, `httpOnly` cookie set, profile returned | Jest + Supertest | Passed |
| TC-02 | Auth | Register with `role: "admin"` | Rejected with 400 validation error | Jest + Supertest | Passed |
| TC-03 | Auth | Refresh token rotation & logout invalidation | New access token issued; post-logout refresh returns 401 | Jest + Supertest | Passed |
| TC-04 | Security | 5 consecutive wrong password attempts | 6th attempt returns 423 `ACCOUNT_LOCKED` | Jest + Supertest | Passed |
| TC-05 | Auth | Forgot password & reset password | Token resets password; login succeeds with new password | Jest + Supertest | Passed |
| TC-06 | RBAC | Student accesses `/admin/users`; Admin promotes role | Student blocked (403); Admin succeeds + `AuditLog` written | Jest + Supertest | Passed |
| TC-07 | Courses | Create course, join via `joinCode`, duplicate join | Join succeeds (200); duplicate returns 409; non-enrolled 403 | Jest + Supertest | Passed |
| TC-08 | Courses | Post XSS announcement & archive course | `<script>` stripped; `AuditLog` + `course_deleted` notifications | Jest + Supertest | Passed |
| TC-09 | Assignments | Draft visibility, publish notification & attachment download | Draft hidden (403); publish notifies; enrolled downloads PDF | Jest + Supertest | Passed |
| TC-10 | Assignments | Disguised `.exe` as `.pdf` & edit/delete safeguards | 400 `INVALID_FILE_TYPE`; 409 safeguard when graded | Jest + Supertest | Passed |
| TC-11 | Submissions | Multi-file upload, resubmission version history & file auth | Version increments v1->v2; other student download 403 | Jest + Supertest | Passed |
| TC-12 | Submissions | Late submission flag & blocked late policy | Auto `isLate: true`; blocked policy returns 400 `DEADLINE_PASSED` | Jest + Supertest | Passed |
| TC-13 | Grading | `not_submitted` filter, late penalty, publish, CSV & ZIP | Penalty applied; hidden until published; CSV escapes `=Bob`; ZIP streamed | Jest + Supertest | Passed |
| TC-14 | Notifications | 24h deadline cron sweep & mark all read | Only pending students notified; `unreadCount` resets to 0 | Jest + Supertest | Passed |
| TC-15 | Security | Static `/uploads` probe, path traversal, NoSQL `$gt` payload | `/uploads` 404; traversal blocked; `$gt` rejected (400) | Jest + Supertest | Passed |
| TC-16 | Frontend UI | Login validation, Courses, AssignmentForm, Submissions, Dashboard | All 7 RTL component tests pass | Vitest + RTL | Passed |
| TC-17 | E2E | Full Teacher -> Student -> Teacher -> Student grading lifecycle | Both E2E Playwright specs pass in headless Chrome | Playwright | Passed |
