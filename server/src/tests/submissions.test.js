import request from 'supertest';
import bcrypt from 'bcrypt';
import { createApp } from '../app.js';
import { User } from '../models/User.js';

const app = createApp();

async function createAndLogin(role, email, name) {
  const passwordHash = await bcrypt.hash('Password123', 10);
  await User.create({ name, email, passwordHash, role, rollNumber: 'CSE777' });
  const res = await request(app).post('/api/v1/auth/login').send({ email, password: 'Password123' });
  return { token: res.body.data.accessToken, user: res.body.data.user };
}

describe('Submissions and File Handling API (Phase 5)', () => {
  it('supports multi-file upload, version history on resubmission, plagiarism hook, and authorized file access', async () => {
    const teacher = await createAndLogin('teacher', 't1@uniportal.edu', 'Prof. Rao');
    const student = await createAndLogin('student', 's1@uniportal.edu', 'Student One');
    const otherStudent = await createAndLogin('student', 's2@uniportal.edu', 'Student Two');

    const courseRes = await request(app)
      .post('/api/v1/courses')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ name: 'Networks', code: 'CS330', semester: 'Fall 2026' });
    const course = courseRes.body.data.course;

    await request(app)
      .post('/api/v1/courses/join')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ joinCode: course.joinCode });
    await request(app)
      .post('/api/v1/courses/join')
      .set('Authorization', `Bearer ${otherStudent.token}`)
      .send({ joinCode: course.joinCode });

    const assignRes = await request(app)
      .post(`/api/v1/courses/${course._id}/assignments`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({
        title: 'Socket Server Lab',
        description: '<p>Upload report and code</p>',
        dueDate: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
        maxMarks: 100,
        allowedFileTypes: ['pdf', 'code'],
        status: 'published',
      });
    const assignmentId = assignRes.body.data.assignment._id;

    const pdfBuf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'utf8');
    const codeBuf = Buffer.from('console.log("hello socket");\n', 'utf8');

    const sub1 = await request(app)
      .post(`/api/v1/assignments/${assignmentId}/submissions`)
      .set('Authorization', `Bearer ${student.token}`)
      .field('notes', 'Version 1')
      .attach('files', pdfBuf, 'report.pdf')
      .attach('files', codeBuf, 'server.js');

    expect(sub1.status).toBe(201);
    expect(sub1.body.data.receipt.receiptId).toMatch(/^RCPT-/);
    expect(sub1.body.data.submission.currentVersion).toBe(1);
    expect(sub1.body.data.submission.plagiarismCheck.status).toBe('checked');

    // Resubmit -> keeps version 1 and adds version 2
    const sub2 = await request(app)
      .post(`/api/v1/assignments/${assignmentId}/submissions`)
      .set('Authorization', `Bearer ${student.token}`)
      .field('notes', 'Fixed bug in server.js')
      .attach('files', pdfBuf, 'report_v2.pdf');

    expect(sub2.status).toBe(201);
    expect(sub2.body.data.submission.currentVersion).toBe(2);
    expect(sub2.body.data.submission.versions).toHaveLength(2);

    const subId = sub2.body.data.submission._id;
    const fileKey = sub2.body.data.submission.versions[0].files[0].storageKey;

    // Owner student and course teacher can download; other student is blocked (403)
    const ownerDl = await request(app)
      .get(`/api/v1/submissions/${subId}/files/1/${fileKey}?inline=true`)
      .set('Authorization', `Bearer ${student.token}`);
    expect(ownerDl.status).toBe(200);

    const otherDl = await request(app)
      .get(`/api/v1/submissions/${subId}/files/1/${fileKey}`)
      .set('Authorization', `Bearer ${otherStudent.token}`);
    expect(otherDl.status).toBe(403);
  });

  it('flags late submissions automatically and blocks when latePolicy is blocked', async () => {
    const teacher = await createAndLogin('teacher', 't2@uniportal.edu', 'Prof. Nair');
    const student = await createAndLogin('student', 's3@uniportal.edu', 'Student Three');

    const courseRes = await request(app)
      .post('/api/v1/courses')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ name: 'Operating Systems', code: 'CS340', semester: 'Fall 2026' });
    const course = courseRes.body.data.course;

    await request(app)
      .post('/api/v1/courses/join')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ joinCode: course.joinCode });

    const pastDue = new Date(Date.now() - 2 * 3600 * 1000).toISOString();

    const blockedAssign = await request(app)
      .post(`/api/v1/courses/${course._id}/assignments`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({
        title: 'Strict Quiz',
        description: '<p>No late allowed</p>',
        dueDate: pastDue,
        maxMarks: 20,
        allowedFileTypes: ['pdf'],
        latePolicy: { mode: 'blocked' },
        status: 'published',
      });

    const pdfBuf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'utf8');
    const blockedSub = await request(app)
      .post(`/api/v1/assignments/${blockedAssign.body.data.assignment._id}/submissions`)
      .set('Authorization', `Bearer ${student.token}`)
      .attach('files', pdfBuf, 'late.pdf');
    expect(blockedSub.status).toBe(400);
    expect(blockedSub.body.error.code).toBe('DEADLINE_PASSED');

    const lateAllowedAssign = await request(app)
      .post(`/api/v1/courses/${course._id}/assignments`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({
        title: 'Late Penalty Lab',
        description: '<p>Late accepted with penalty</p>',
        dueDate: pastDue,
        maxMarks: 100,
        allowedFileTypes: ['pdf'],
        latePolicy: { mode: 'penalty', penaltyPercentPerDay: 10, maxPenaltyPercent: 50 },
        status: 'published',
      });

    const lateSub = await request(app)
      .post(`/api/v1/assignments/${lateAllowedAssign.body.data.assignment._id}/submissions`)
      .set('Authorization', `Bearer ${student.token}`)
      .attach('files', pdfBuf, 'late_ok.pdf');
    expect(lateSub.status).toBe(201);
    expect(lateSub.body.data.submission.isLate).toBe(true);
    expect(lateSub.body.data.submission.status).toBe('late');
  });
});
