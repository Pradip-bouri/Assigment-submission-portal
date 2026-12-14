import request from 'supertest';
import bcrypt from 'bcrypt';
import { createApp } from '../app.js';
import { User } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';
import { Notification } from '../models/Notification.js';

const app = createApp();

async function createAndLogin(role, email, name) {
  const passwordHash = await bcrypt.hash('Password123', 10);
  await User.create({ name, email, passwordHash, role, rollNumber: role === 'student' ? 'CSE901' : '' });
  const res = await request(app).post('/api/v1/auth/login').send({ email, password: 'Password123' });
  return { token: res.body.data.accessToken, user: res.body.data.user };
}

describe('Courses and Enrollment API (Phase 3)', () => {
  it('allows teacher to create a course and student to join via joinCode', async () => {
    const teacher = await createAndLogin('teacher', 't1@uniportal.edu', 'Prof. Rao');
    const student = await createAndLogin('student', 's1@uniportal.edu', 'Student One');
    const outsider = await createAndLogin('student', 's2@uniportal.edu', 'Outsider');

    const createRes = await request(app)
      .post('/api/v1/courses')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({
        name: 'Distributed Systems',
        code: 'CS401',
        description: 'Consensus and replication',
        semester: 'Fall 2026',
      });

    expect(createRes.status).toBe(201);
    const course = createRes.body.data.course;
    expect(course.code).toBe('CS401');
    expect(course.joinCode).toBeTruthy();

    // Non-enrolled student is blocked from viewing course details
    const blockedRes = await request(app)
      .get(`/api/v1/courses/${course._id}`)
      .set('Authorization', `Bearer ${outsider.token}`);
    expect(blockedRes.status).toBe(403);

    // Student joins via code
    const joinRes = await request(app)
      .post('/api/v1/courses/join')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ joinCode: course.joinCode });
    expect(joinRes.status).toBe(200);

    // Duplicate join returns 409
    const dupJoin = await request(app)
      .post('/api/v1/courses/join')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ joinCode: course.joinCode });
    expect(dupJoin.status).toBe(409);

    // Enrolled student can view course details
    const detailRes = await request(app)
      .get(`/api/v1/courses/${course._id}`)
      .set('Authorization', `Bearer ${student.token}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.enrolledStudents).toHaveLength(1);
  });

  it('allows teacher to invite student, post sanitized announcement, and soft delete with audit + notifications', async () => {
    const teacher = await createAndLogin('teacher', 't2@uniportal.edu', 'Prof. Nair');
    const student = await createAndLogin('student', 's3@uniportal.edu', 'Student Three');

    const createRes = await request(app)
      .post('/api/v1/courses')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({
        name: 'Software Testing',
        code: 'SE402',
        semester: 'Fall 2026',
      });
    const courseId = createRes.body.data.course._id;

    const inviteRes = await request(app)
      .post(`/api/v1/courses/${courseId}/invite`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ email: 's3@uniportal.edu' });
    expect(inviteRes.status).toBe(201);

    // Announcement sanitizes XSS script tag
    const annRes = await request(app)
      .post(`/api/v1/courses/${courseId}/announcements`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({
        title: 'Exam Schedule',
        body: '<p>Midterm is Friday</p><script>alert("xss")</script>',
      });
    expect(annRes.status).toBe(201);
    expect(annRes.body.data.announcement.body).not.toContain('<script>');
    expect(annRes.body.data.announcement.body).toContain('Midterm is Friday');

    // Soft delete course
    const delRes = await request(app)
      .delete(`/api/v1/courses/${courseId}`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(delRes.status).toBe(200);

    const audits = await AuditLog.find({ action: 'course_deleted' });
    expect(audits).toHaveLength(1);

    const notifs = await Notification.find({ recipient: student.user.id, type: 'course_deleted' });
    expect(notifs).toHaveLength(1);
  });
});
