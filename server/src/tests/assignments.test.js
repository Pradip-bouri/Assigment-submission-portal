import request from 'supertest';
import bcrypt from 'bcrypt';
import { createApp } from '../app.js';
import { User } from '../models/User.js';
import { Submission } from '../models/Submission.js';
import { Grade } from '../models/Grade.js';
import { Notification } from '../models/Notification.js';

const app = createApp();

async function createAndLogin(role, email, name) {
  const passwordHash = await bcrypt.hash('Password123', 10);
  await User.create({ name, email, passwordHash, role });
  const res = await request(app).post('/api/v1/auth/login').send({ email, password: 'Password123' });
  return { token: res.body.data.accessToken, user: res.body.data.user };
}

describe('Assignments API (Phase 4)', () => {
  it('enforces draft visibility, notifies enrolled students on publish, and serves authorized attachments', async () => {
    const teacher = await createAndLogin('teacher', 't1@uniportal.edu', 'Prof. Rao');
    const student = await createAndLogin('student', 's1@uniportal.edu', 'Student One');

    const courseRes = await request(app)
      .post('/api/v1/courses')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ name: 'Algorithms', code: 'CS310', semester: 'Fall 2026' });
    const course = courseRes.body.data.course;

    await request(app)
      .post('/api/v1/courses/join')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ joinCode: course.joinCode });

    const dueDate = new Date(Date.now() + 72 * 3600 * 1000).toISOString();
    const pdfBuffer = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'utf8');

    const draftRes = await request(app)
      .post(`/api/v1/courses/${course._id}/assignments`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .field('title', 'Lab 1 Spec')
      .field('description', '<p>Implement Dijkstra</p>')
      .field('dueDate', dueDate)
      .field('maxMarks', '100')
      .field('allowedFileTypes', JSON.stringify(['pdf', 'zip']))
      .field('status', 'draft')
      .attach('attachments', pdfBuffer, 'lab1.pdf');

    expect(draftRes.status).toBe(201);
    const assignment = draftRes.body.data.assignment;
    expect(assignment.attachments).toHaveLength(1);

    // Student cannot view draft assignment
    const studentDraftList = await request(app)
      .get(`/api/v1/courses/${course._id}/assignments`)
      .set('Authorization', `Bearer ${student.token}`);
    expect(studentDraftList.body.data.assignments).toHaveLength(0);

    const blockedDetail = await request(app)
      .get(`/api/v1/assignments/${assignment._id}`)
      .set('Authorization', `Bearer ${student.token}`);
    expect(blockedDetail.status).toBe(403);

    // Publish assignment -> triggers notification
    const pubRes = await request(app)
      .patch(`/api/v1/assignments/${assignment._id}`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ status: 'published' });
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.assignment.status).toBe('published');

    const notifs = await Notification.find({ recipient: student.user.id, type: 'assignment_published' });
    expect(notifs).toHaveLength(1);

    // Enrolled student can download attachment
    const fileKey = assignment.attachments[0].storageKey;
    const dlRes = await request(app)
      .get(`/api/v1/assignments/${assignment._id}/attachments/${fileKey}`)
      .set('Authorization', `Bearer ${student.token}`);
    expect(dlRes.status).toBe(200);
    expect(dlRes.headers['content-type']).toContain('application/pdf');
  });

  it('rejects fake disguised attachment MIME types and enforces edit/delete safeguards when submissions exist', async () => {
    const teacher = await createAndLogin('teacher', 't2@uniportal.edu', 'Prof. Nair');
    const student = await createAndLogin('student', 's2@uniportal.edu', 'Student Two');

    const courseRes = await request(app)
      .post('/api/v1/courses')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ name: 'Compilers', code: 'CS410', semester: 'Fall 2026' });
    const course = courseRes.body.data.course;

    const fakePdf = Buffer.from('MZ\x90\x00\x03\x00\x00\x00', 'binary');
    const badAttachRes = await request(app)
      .post(`/api/v1/courses/${course._id}/assignments`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .field('title', 'Bad File Test')
      .field('description', '<p>Testing magic bytes</p>')
      .field('dueDate', new Date(Date.now() + 48 * 3600 * 1000).toISOString())
      .field('maxMarks', '50')
      .attach('attachments', fakePdf, 'malware.pdf');
    expect(badAttachRes.status).toBe(400);
    expect(badAttachRes.body.error.code).toBe('INVALID_FILE_TYPE');

    const goodRes = await request(app)
      .post(`/api/v1/courses/${course._id}/assignments`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({
        title: 'Parser Project',
        description: '<p>Build LR(1) parser</p>',
        dueDate: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
        maxMarks: 100,
        allowedFileTypes: ['pdf', 'zip'],
        status: 'published',
      });
    const assignmentId = goodRes.body.data.assignment._id;

    // Seed a submission & grade to trigger safeguards
    const sub = await Submission.create({
      student: student.user.id,
      assignment: assignmentId,
      course: course._id,
      status: 'graded',
      submittedAt: new Date(),
      versions: [
        {
          versionNumber: 1,
          submittedAt: new Date(),
          receiptId: 'RCPT-TEST',
          files: [
            {
              originalName: 'test.pdf',
              storageKey: 'test.pdf',
              mimeType: 'application/pdf',
              size: 100,
              sha256: 'abc',
            },
          ],
        },
      ],
    });
    await Grade.create({
      submission: sub._id,
      assignment: assignmentId,
      student: student.user.id,
      course: course._id,
      gradedBy: teacher.user.id,
      rawMarks: 90,
      finalMarks: 90,
    });

    // Changing maxMarks without confirmSafeguard is blocked
    const guardRes = await request(app)
      .patch(`/api/v1/assignments/${assignmentId}`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ maxMarks: 80 });
    expect(guardRes.status).toBe(409);
    expect(guardRes.body.error.code).toBe('SAFEGUARD_CONFIRMATION_REQUIRED');

    // Deleting graded assignment without force is blocked
    const delBlocked = await request(app)
      .delete(`/api/v1/assignments/${assignmentId}`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(delBlocked.status).toBe(409);
  });
});
