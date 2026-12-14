import request from 'supertest';
import bcrypt from 'bcrypt';
import { createApp } from '../app.js';
import { User } from '../models/User.js';

const app = createApp();

describe('Security Hardening & Edge Cases (Phase 8)', () => {
  it('blocks static access to /uploads and rejects unauthenticated requests', async () => {
    const staticRes = await request(app).get('/uploads/seed-sample-srs.pdf');
    expect(staticRes.status).toBe(404);

    const unauthRes = await request(app).get('/api/v1/courses');
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.body.success).toBe(false);
  });

  it('prevents path traversal on file download endpoints and returns rate limit headers on login', async () => {
    const passwordHash = await bcrypt.hash('Password123', 10);
    await User.create({ name: 'Sec Student', email: 'sec@uniportal.edu', passwordHash, role: 'student' });

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'sec@uniportal.edu', password: 'Password123' });

    expect(loginRes.status).toBe(200);
    expect(loginRes.headers['ratelimit-limit']).toBeDefined();

    const token = loginRes.body.data.accessToken;

    const traversal = await request(app)
      .get('/api/v1/submissions/507f1f77bcf86cd799439011/files/1/..%2F..%2F.env')
      .set('Authorization', `Bearer ${token}`);
    expect([400, 403, 404]).toContain(traversal.status);
  });

  it('sanitizes NoSQL operator injection attempts in auth payloads', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: { $gt: '' },
        password: 'Password123',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});
