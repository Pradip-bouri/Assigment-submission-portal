import request from 'supertest';
import bcrypt from 'bcrypt';
import { createApp } from '../app.js';
import { User } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';
import { Notification } from '../models/Notification.js';

const app = createApp();

async function createAndLogin(role, email, name, rollNumber = '') {
  const passwordHash = await bcrypt.hash('Password123', 10);
  await User.create({ name, email, passwordHash, role, rollNumber });
  const res = await request(app).post('/api/v1/auth/login').send({ email, password: 'Password123' });
  return { token: res.body.data.accessToken, user: res.body.data.user };
}

describe('Grading, Publishing, CSV Export, and Bulk ZIP (Phase 6)', () => {
  it('filters submissions (including not_submitted), grades with late penalty, hides until published, exports CSV and ZIP', async () => {
    const teacher = await createAndLogin('teacher', 't1@uniportal.edu', 'Prof. Rao');
    const student1 = await createAndLogin('student', 's1@uniportal.edu', 'Alice', 'CSE01');
    const student2 = await createAndLogin('student', 's2@uniportal.edu', '=Bob', 'CSE02');

    const courseRes = await request(app)
      .post('/api/v1/courses')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ name: 'Software Design', code: 'CS350', semester: 'Fall 2026' });
    const course = courseRes.body.data.course;

    for (const s of [student1, student2]) {
      await request(app)
        .post('/api/v1/courses/join')
        .set('Authorization', `Bearer ${s.token}`)
        .send({ joinCode: course.joinCode });
    }

    // Create past-due assignment with 10%/day penalty so student1 submission is late
    const assignRes = await request(app)
      .post(`/api/v1/courses/${course._id}/assignments`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({
        title: 'UML Lab',
        description: '<p>Draw class diagrams</p>',
        dueDate: new Date(Date.now() - 12 * 3600 * 1000).toISOString(),
        maxMarks: 100,
        allowedFileTypes: ['pdf'],
        latePolicy: { mode: 'penalty', penaltyPercentPerDay: 10, maxPenaltyPercent: 50 },
        status: 'published',
      });
    const assignmentId = assignRes.body.data.assignment._id;

    const pdfBuf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'utf8');
    const subRes = await request(app)
      .post(`/api/v1/assignments/${assignmentId}/submissions`)
      .set('Authorization', `Bearer ${student1.token}`)
      .attach('files', pdfBuf, 'uml.pdf');
    const submissionId = subRes.body.data.submission._id;

    // Filter not_submitted -> should return Bob
    const notSubRes = await request(app)
      .get(`/api/v1/assignments/${assignmentId}/submissions?status=not_submitted`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(notSubRes.status).toBe(200);
    expect(notSubRes.body.data.items).toHaveLength(1);
    expect(notSubRes.body.data.items[0].student.rollNumber).toBe('CSE02');

    // Grade student1 (unpublished draft grade) -> 10% late penalty applied (80 -> 72)
    const gradeRes = await request(app)
      .put(`/api/v1/submissions/${submissionId}/grade`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({
        rawMarks: 80,
        feedback: 'Good diagrams.',
        publish: false,
      });
    expect(gradeRes.status).toBe(200);
    expect(gradeRes.body.data.grade.latePenaltyApplied).toBe(8);
    expect(gradeRes.body.data.grade.finalMarks).toBe(72);

    // Student cannot see unpublished grade
    const hiddenGradeRes = await request(app)
      .get(`/api/v1/assignments/${assignmentId}/submissions/me`)
      .set('Authorization', `Bearer ${student1.token}`);
    expect(hiddenGradeRes.body.data.grade).toBeNull();

    // Publish grades -> notifies student1 & logs audit
    const pubRes = await request(app)
      .patch(`/api/v1/assignments/${assignmentId}/grades/publish`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.publishedCount).toBe(1);

    const visibleGradeRes = await request(app)
      .get(`/api/v1/assignments/${assignmentId}/submissions/me`)
      .set('Authorization', `Bearer ${student1.token}`);
    expect(visibleGradeRes.body.data.grade.finalMarks).toBe(72);

    const notifs = await Notification.find({ recipient: student1.user.id, type: 'grade_published' });
    expect(notifs).toHaveLength(1);
    const audits = await AuditLog.find({ action: { $in: ['grade_created', 'grade_published'] } });
    expect(audits.length).toBeGreaterThanOrEqual(2);

    // Export CSV -> neutralizes formula prefix '=Bob'
    const csvRes = await request(app)
      .get(`/api/v1/assignments/${assignmentId}/grades/export`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain("'=Bob");
    expect(csvRes.text).toContain('72');

    // Bulk ZIP download
    const zipRes = await request(app)
      .get(`/api/v1/assignments/${assignmentId}/submissions/download-zip`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(zipRes.status).toBe(200);
    expect(zipRes.headers['content-type']).toContain('application/zip');
  });
});
