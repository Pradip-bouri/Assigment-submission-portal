export const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'University Assignment Submission Portal API',
    version: '1.0.0',
    description:
      'RESTful API v1 for university courses, assignments, submissions, grading, notifications, and dashboards.',
  },
  servers: [{ url: '/api/v1', description: 'API v1' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/health': {
      get: { tags: ['System'], summary: 'Health check', responses: { 200: { description: 'OK' } } },
    },
    '/auth/register': {
      post: { tags: ['Auth'], summary: 'Register student or teacher', responses: { 201: { description: 'Created' } } },
    },
    '/auth/login': {
      post: { tags: ['Auth'], summary: 'Login (access JWT + httpOnly refresh cookie)', responses: { 200: { description: 'OK' }, 423: { description: 'Locked' } } },
    },
    '/auth/refresh': {
      post: { tags: ['Auth'], summary: 'Rotate refresh token and issue access JWT', responses: { 200: { description: 'OK' } } },
    },
    '/auth/logout': {
      post: { tags: ['Auth'], summary: 'Logout and clear refresh cookie', responses: { 200: { description: 'OK' } } },
    },
    '/auth/forgot-password': {
      post: { tags: ['Auth'], summary: 'Request password reset token email', responses: { 200: { description: 'OK' } } },
    },
    '/auth/reset-password': {
      post: { tags: ['Auth'], summary: 'Reset password using token', responses: { 200: { description: 'OK' } } },
    },
    '/users/me': {
      get: { tags: ['Users'], security: [{ bearerAuth: [] }], summary: 'Get own profile', responses: { 200: { description: 'OK' } } },
      patch: { tags: ['Users'], security: [{ bearerAuth: [] }], summary: 'Update own profile', responses: { 200: { description: 'OK' } } },
    },
    '/admin/users': {
      get: { tags: ['Admin'], security: [{ bearerAuth: [] }], summary: 'List users (admin)', responses: { 200: { description: 'OK' } } },
    },
    '/admin/users/{id}/role': {
      patch: { tags: ['Admin'], security: [{ bearerAuth: [] }], summary: 'Assign user role (admin)', responses: { 200: { description: 'OK' } } },
    },
    '/admin/users/{id}': {
      delete: { tags: ['Admin'], security: [{ bearerAuth: [] }], summary: 'Soft delete user (admin)', responses: { 200: { description: 'OK' } } },
    },
    '/admin/audit-logs': {
      get: { tags: ['Admin'], security: [{ bearerAuth: [] }], summary: 'View audit logs (admin)', responses: { 200: { description: 'OK' } } },
    },
    '/courses': {
      get: { tags: ['Courses'], security: [{ bearerAuth: [] }], summary: 'List accessible courses', responses: { 200: { description: 'OK' } } },
      post: { tags: ['Courses'], security: [{ bearerAuth: [] }], summary: 'Create course (teacher/admin)', responses: { 201: { description: 'Created' } } },
    },
    '/courses/join': {
      post: { tags: ['Courses'], security: [{ bearerAuth: [] }], summary: 'Join course by code (student)', responses: { 200: { description: 'Joined' } } },
    },
    '/courses/{id}': {
      get: { tags: ['Courses'], security: [{ bearerAuth: [] }], summary: 'Get course detail, roster, announcements, assignments', responses: { 200: { description: 'OK' } } },
      patch: { tags: ['Courses'], security: [{ bearerAuth: [] }], summary: 'Update course (teacher/admin)', responses: { 200: { description: 'OK' } } },
      delete: { tags: ['Courses'], security: [{ bearerAuth: [] }], summary: 'Archive course & notify students (teacher/admin)', responses: { 200: { description: 'OK' } } },
    },
    '/courses/{id}/invite': {
      post: { tags: ['Courses'], security: [{ bearerAuth: [] }], summary: 'Invite/enroll student by email', responses: { 201: { description: 'Enrolled' } } },
    },
    '/courses/{id}/announcements': {
      post: { tags: ['Courses'], security: [{ bearerAuth: [] }], summary: 'Post course announcement', responses: { 201: { description: 'Posted' } } },
    },
    '/courses/{courseId}/assignments': {
      get: { tags: ['Assignments'], security: [{ bearerAuth: [] }], summary: 'List course assignments', responses: { 200: { description: 'OK' } } },
      post: { tags: ['Assignments'], security: [{ bearerAuth: [] }], summary: 'Create assignment with optional attachments', responses: { 201: { description: 'Created' } } },
    },
    '/assignments/{id}': {
      get: { tags: ['Assignments'], security: [{ bearerAuth: [] }], summary: 'Get assignment detail', responses: { 200: { description: 'OK' } } },
      patch: { tags: ['Assignments'], security: [{ bearerAuth: [] }], summary: 'Update assignment (with submission safeguards)', responses: { 200: { description: 'OK' } } },
      delete: { tags: ['Assignments'], security: [{ bearerAuth: [] }], summary: 'Soft delete assignment', responses: { 200: { description: 'OK' } } },
    },
    '/assignments/{id}/attachments/{fileKey}': {
      get: { tags: ['Assignments'], security: [{ bearerAuth: [] }], summary: 'Authorized attachment download', responses: { 200: { description: 'File stream' } } },
    },
    '/assignments/{id}/submissions': {
      post: { tags: ['Submissions'], security: [{ bearerAuth: [] }], summary: 'Upload/resubmit files (student)', responses: { 201: { description: 'Submitted' } } },
      get: { tags: ['Grading'], security: [{ bearerAuth: [] }], summary: 'List assignment submissions with filter & search (teacher/admin)', responses: { 200: { description: 'OK' } } },
    },
    '/assignments/{id}/submissions/me': {
      get: { tags: ['Submissions'], security: [{ bearerAuth: [] }], summary: 'Get student own submission, versions, and published grade', responses: { 200: { description: 'OK' } } },
    },
    '/assignments/{id}/submissions/download-zip': {
      get: { tags: ['Grading'], security: [{ bearerAuth: [] }], summary: 'Bulk download latest submissions as ZIP', responses: { 200: { description: 'ZIP stream' } } },
    },
    '/submissions/{id}/files/{version}/{fileKey}': {
      get: { tags: ['Submissions'], security: [{ bearerAuth: [] }], summary: 'Authorized file preview/download', responses: { 200: { description: 'File stream' } } },
    },
    '/submissions/{id}/grade': {
      put: { tags: ['Grading'], security: [{ bearerAuth: [] }], summary: 'Create or update grade, rubric scores, and feedback', responses: { 200: { description: 'OK' } } },
    },
    '/assignments/{id}/grades/publish': {
      patch: { tags: ['Grading'], security: [{ bearerAuth: [] }], summary: 'Publish all graded submissions and notify students', responses: { 200: { description: 'Published' } } },
    },
    '/assignments/{id}/grades/export': {
      get: { tags: ['Grading'], security: [{ bearerAuth: [] }], summary: 'Export assignment grades to CSV', responses: { 200: { description: 'CSV file' } } },
    },
    '/notifications': {
      get: { tags: ['Notifications'], security: [{ bearerAuth: [] }], summary: 'List user notifications & unread count', responses: { 200: { description: 'OK' } } },
    },
    '/notifications/read-all': {
      patch: { tags: ['Notifications'], security: [{ bearerAuth: [] }], summary: 'Mark all notifications read', responses: { 200: { description: 'OK' } } },
    },
    '/notifications/{id}/read': {
      patch: { tags: ['Notifications'], security: [{ bearerAuth: [] }], summary: 'Mark notification read', responses: { 200: { description: 'OK' } } },
    },
    '/dashboards/student': {
      get: { tags: ['Dashboards'], security: [{ bearerAuth: [] }], summary: 'Student dashboard metrics', responses: { 200: { description: 'OK' } } },
    },
    '/dashboards/teacher': {
      get: { tags: ['Dashboards'], security: [{ bearerAuth: [] }], summary: 'Teacher analytics & queue', responses: { 200: { description: 'OK' } } },
    },
    '/dashboards/admin': {
      get: { tags: ['Dashboards'], security: [{ bearerAuth: [] }], summary: 'Admin system statistics & activity', responses: { 200: { description: 'OK' } } },
    },
  },
};
