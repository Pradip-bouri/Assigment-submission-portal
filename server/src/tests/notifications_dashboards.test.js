import request from 'supertest';
import bcrypt from 'bcrypt';
import { createApp } from '../app.js';
import { User } from '../models/User.js';
import { Assignment } from '../models/Assignment.js';
import { runDeadlineReminderSweep } from '../jobs/deadlineReminder.job.js';

const app = createApp();

async function createAndLogin(role, email, name) {
  const passwordHash = await bcrypt.hash('Password123', 10);
  await User.create({ name, email, passwordHash, role });
  const res = await request(app).post('/api/v1/auth/login').send({ email, password: 'Password123' });
  return { token: res.body.data.accessToken, user: res.body.data.user };
}

describe('Notifications, 24h Deadline Cron, and Dashboards API (Phase 7)', () => {
  it('runs 24h deadline reminder sweep only for pending students and supports notification read endpoints', async () => {
    const teacher = await createAndLogin('teacher', 't1@uniportal.edu', 'Prof. Rao');
    const student1 = await createAndLogin('student', 's1@uniportal.edu', 'Submitted Student');
    const student2 = await createAndLogin('student', 's2@uniportal.edu', 'Pending Student');

    const courseRes = await request(app)
      .post('/api/v1/courses')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ name: 'Cloud Computing', code: 'CS460', semester: 'Fall 2026' });
    const course = courseRes.body.data.course;

    for (const s of [student1, student2]) {
      await request(app)
        .post('/api/v1/courses/join')
        .set('Authorization', `Bearer ${s.token}`)
        .send({ joinCode: course.joinCode });
    }

    const dueIn12h = new Date(Date.now() + 12 * 3600 * 1000).toISOString();
    const assignRes = await request(app)
      .post(`/api/v1/courses/${course._id}/assignments`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({
        title: 'Docker Lab',
        description: '<p>Containerize Express API</p>',
        dueDate: dueIn12h,
        maxMarks: 100,
        allowedFileTypes: ['pdf'],
        status: 'published',
      });
    const assignmentId = assignRes.body.data.assignment._id;

    // Student1 submits early
    const pdfBuf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'utf8');
    await request(app)
      .post(`/api/v1/assignments/${assignmentId}/submissions`)
      .set('Authorization', `Bearer ${student1.token}`)
      .attach('files', pdfBuf, 'docker.pdf');

    // Run 24h reminder sweep -> only student2 gets deadline_24h
    const sweep = await runDeadlineReminderSweep();
    expect(sweep.assignmentsChecked).toBe(1);
    expect(sweep.remindersSent).toBe(1);

    const updatedAssign = await Assignment.findById(assignmentId);
    expect(updatedAssign.reminderSent24h).toBe(true);

    const s2Notifs = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${student2.token}`);
    expect(s2Notifs.status).toBe(200);
    expect(s2Notifs.body.data.items.some((n) => n.type === 'deadline_24h')).toBe(true);
    expect(s2Notifs.body.data.unreadCount).toBeGreaterThanOrEqual(1);

    const markAll = await request(app)
      .patch('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${student2.token}`);
    expect(markAll.status).toBe(200);

    const afterRead = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${student2.token}`);
    expect(afterRead.body.data.unreadCount).toBe(0);
  });

  it('returns role-specific dashboard metrics for student, teacher, and admin', async () => {
    const admin = await createAndLogin('admin', 'admin@uniportal.edu', 'Admin');
    const teacher = await createAndLogin('teacher', 't2@uniportal.edu', 'Prof. Nair');
    const student = await createAndLogin('student', 's3@uniportal.edu', 'Student Three');

    const courseRes = await request(app)
      .post('/api/v1/courses')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ name: 'AI Systems', code: 'CS470', semester: 'Fall 2026' });
    const course = courseRes.body.data.course;

    await request(app)
      .post('/api/v1/courses/join')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ joinCode: course.joinCode });

    await request(app)
      .post(`/api/v1/courses/${course._id}/assignments`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({
        title: 'Search Algorithms',
        description: '<p>Implement A*</p>',
        dueDate: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
        maxMarks: 100,
        status: 'published',
      });

    const [sDash, tDash, aDash] = await Promise.all([
      request(app).get('/api/v1/dashboards/student').set('Authorization', `Bearer ${student.token}`),
      request(app).get('/api/v1/dashboards/teacher').set('Authorization', `Bearer ${teacher.token}`),
      request(app).get('/api/v1/dashboards/admin').set('Authorization', `Bearer ${admin.token}`),
    ]);

    expect(sDash.status).toBe(200);
    expect(sDash.body.data.stats.enrolledCoursesCount).toBe(1);
    expect(sDash.body.data.stats.pendingCount).toBe(1);

    expect(tDash.status).toBe(200);
    expect(tDash.body.data.stats.coursesCount).toBe(1);
    expect(tDash.body.data.assignmentRates).toHaveLength(1);

    expect(aDash.status).toBe(200);
    expect(aDash.body.data.stats.totalUsers).toBe(3);
    expect(aDash.body.data.stats.totalCourses).toBe(1);
  });
});
