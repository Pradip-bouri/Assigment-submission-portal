# Software Requirements & Architecture Documentation

## 1. SRS Summary

### Purpose
The **University Assignment Submission Portal (UniPortal)** streamlines academic coursework management for a university software engineering department. It provides role-based workspaces for Administrators, Teachers, and Students to manage courses, publish assignments with strict file/deadline policies, upload versioned submissions securely, grade with optional rubrics, and deliver real-time + email notifications.

### Functional Requirements
1. **Authentication & RBAC**: Registration (`student`/`teacher`), JWT access + `httpOnly` rotating refresh token, password reset flow, 5-attempt lockout, profile management, and Express + React role guards (`admin`, `teacher`, `student`).
2. **Courses & Enrollment**: Teachers create courses with unique join codes; students enroll via code or teacher invitation; course detail hosts assignments, roster, and sanitized announcements.
3. **Assignments**: Rich-text instructions, optional reference attachments, configurable allowed file types (`pdf`, `docx`, `zip`, `image`, `code`), size limits, draft/published states, late policies (`allowed`, `penalty`, `blocked`), optional rubric, and safeguards when submissions exist.
4. **Submissions**: Multi-file drag-and-drop upload with progress tracking, magic-byte real MIME validation, full version history until deadline, automatic late flagging, confirmation receipt, plagiarism-check hook, and authorized preview/download.
5. **Grading & Exports**: Filterable/searchable submissions table (`submitted`, `late`, `not_submitted`, `graded`), inline PDF/image preview, bulk ZIP download, rubric scoring + feedback, publish toggle, CSV grade export, and immutable audit logging.
6. **Notifications & Dashboards**: Socket.io + polling notification bell, Nodemailer email alerts, `node-cron` 24-hour deadline reminders, and role-specific dashboards with Recharts analytics.

### Non-Functional Requirements
- **Security**: No static exposure of `/uploads`, path-traversal prevention, `helmet`, strict CORS, rate limiting, XSS sanitization, NoSQL operator sanitization, and audit trails.
- **Timezones**: Persisted in UTC; formatted in `Asia/Kolkata` (`IST`) by default.
- **Accessibility & UX**: Responsive mobile-first layout, light/dark themes, keyboard navigation, ARIA labels, loading skeletons, and empty states.

---

## 2. Use Case Diagram

```mermaid
flowchart LR
    Admin(["Admin"])
    Teacher(["Teacher"])
    Student(["Student"])

    subgraph Portal["UniPortal System"]
        UC1["Manage Users & Roles"]
        UC2["View System Stats & Audit Logs"]
        UC3["Create / Archive Course & Post Announcements"]
        UC4["Create / Publish Assignments & Rubrics"]
        UC5["Review, Preview, Bulk ZIP & Grade Submissions"]
        UC6["Export Grades CSV"]
        UC7["Join Course via Code"]
        UC8["Submit / Resubmit Files & View Receipts"]
        UC9["View Published Grades & Notifications"]
    end

    Admin --> UC1
    Admin --> UC2
    Teacher --> UC3
    Teacher --> UC4
    Teacher --> UC5
    Teacher --> UC6
    Student --> UC7
    Student --> UC8
    Student --> UC9
```

---

## 3. ER / Schema Diagram

```mermaid
erDiagram
    USER ||--o{ COURSE : teaches
    USER ||--o{ ENROLLMENT : enrolls
    COURSE ||--o{ ENROLLMENT : has
    COURSE ||--o{ ASSIGNMENT : contains
    ASSIGNMENT ||--o{ SUBMISSION : receives
    USER ||--o{ SUBMISSION : submits
    SUBMISSION ||--o| GRADE : evaluated_by
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ AUDITLOG : performs

    USER {
        ObjectId _id PK
        string name
        string email UK
        string role
        string rollNumber
        string department
        number semester
        boolean isDeleted
    }
    COURSE {
        ObjectId _id PK
        string code UK
        string joinCode UK
        string name
        string semester
        ObjectId teacher FK
        array announcements
        boolean isDeleted
    }
    ENROLLMENT {
        ObjectId _id PK
        ObjectId student FK
        ObjectId course FK
        string enrolledBy
        string status
    }
    ASSIGNMENT {
        ObjectId _id PK
        ObjectId course FK
        string title
        date dueDate
        number maxMarks
        array allowedFileTypes
        object latePolicy
        array rubric
        string status
    }
    SUBMISSION {
        ObjectId _id PK
        ObjectId student FK
        ObjectId assignment FK
        string status
        number currentVersion
        boolean isLate
        array versions
    }
    GRADE {
        ObjectId _id PK
        ObjectId submission FK
        number rawMarks
        number latePenaltyApplied
        number finalMarks
        boolean isPublished
    }
    NOTIFICATION {
        ObjectId _id PK
        ObjectId recipient FK
        string type
        boolean isRead
    }
    AUDITLOG {
        ObjectId _id PK
        ObjectId actor FK
        string action
        string entityType
        ObjectId entityId
    }
```

---

## 4. Sequence Diagram — Submit Assignment

```mermaid
sequenceDiagram
    actor S as Student
    participant UI as React Client
    participant API as Express Submission Controller
    participant Val as FileValidation & Storage
    participant DB as MongoDB
    participant Notif as Notification & Email

    S->>UI: Drag & drop files + click Submit
    UI->>API: POST /api/v1/assignments/:id/submissions (Bearer JWT + Multipart)
    API->>DB: Verify published assignment & active Enrollment
    API->>API: Check deadline at persistence time vs latePolicy
    alt Deadline passed & policy == blocked
        API-->>UI: 400 DEADLINE_PASSED
    else Allowed / On Time
        API->>Val: Inspect magic bytes (file-type) & maxFileSizeBytes
        Val->>Val: Save UUID file keys to private /uploads
        API->>DB: Atomic upsert Submission (push new version + receiptId)
        API->>Notif: Create submission_received notification + send receipt email
        API-->>UI: 201 { submission, receipt }
        UI-->>S: Display receipt ID, IST timestamp & version history
    end
```

---

## 5. Sequence Diagram — Grade Submission

```mermaid
sequenceDiagram
    actor T as Teacher
    participant UI as React Grading Table
    participant API as Express Grade Controller
    participant DB as MongoDB
    participant Audit as AuditLog
    participant Notif as Notification & Socket.io

    T->>UI: Open student submission & preview PDF
    UI->>API: GET /api/v1/submissions/:id/files/:ver/:key?inline=true
    API->>DB: Verify course teacher ownership
    API-->>UI: Authorized PDF stream
    T->>UI: Enter rubric scores, feedback & click Save Grade
    UI->>API: PUT /api/v1/submissions/:id/grade
    API->>API: Calculate late penalty (if latePolicy == penalty)
    API->>DB: Upsert Grade & update Submission status = 'graded'
    API->>Audit: Record grade_created / grade_updated (before/after)
    opt Publish == true
        API->>Notif: Emit Socket.io grade_published + send email to student
    end
    API-->>UI: 200 { grade }
```
