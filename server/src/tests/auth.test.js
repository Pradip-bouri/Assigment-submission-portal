import request from 'supertest';
import { createApp } from '../app.js';
import { User } from '../models/User.js';
import bcrypt from 'bcrypt';

const app = createApp();

describe('Auth, RBAC, and Profile API (Phase 2)', () => {
  it('registers a student, sets httpOnly refresh cookie, and fetches profile', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Aarav Patel',
      email: 'aarav@uniportal.edu',
      password: 'Password123',
      role: 'student',
      rollNumber: 'CSE101',
      department: 'CSE',
      semester: 5,
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.user.role).toBe('student');
    expect(res.headers['set-cookie']).toBeDefined();

    const meRes = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${res.body.data.accessToken}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('aarav@uniportal.edu');
    expect(meRes.body.data.user.rollNumber).toBe('CSE101');
  });

  it('prevents privilege escalation to admin during registration', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Sneaky User',
      email: 'sneaky@uniportal.edu',
      password: 'Password123',
      role: 'admin',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('rotates refresh token on /auth/refresh and invalidates on /auth/logout', async () => {
    const agent = request.agent(app);
    const reg = await agent.post('/api/v1/auth/register').send({
      name: 'Riya Verma',
      email: 'riya@uniportal.edu',
      password: 'Password123',
    });
    expect(reg.status).toBe(201);

    const refreshRes = await agent.post('/api/v1/auth/refresh');
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();

    const logoutRes = await agent.post('/api/v1/auth/logout');
    expect(logoutRes.status).toBe(200);

    const postLogoutRefresh = await agent.post('/api/v1/auth/refresh');
    expect(postLogoutRefresh.status).toBe(401);
  });

  it('locks account after 5 consecutive failed login attempts', async () => {
    const hash = await bcrypt.hash('CorrectPass1', 10);
    await User.create({
      name: 'Lock Test',
      email: 'lock@uniportal.edu',
      passwordHash: hash,
      role: 'student',
    });

    for (let i = 0; i < 5; i += 1) {
      const fail = await request(app).post('/api/v1/auth/login').send({
        email: 'lock@uniportal.edu',
        password: 'WrongPassword1',
      });
      expect(fail.status).toBe(401);
    }

    const lockedRes = await request(app).post('/api/v1/auth/login').send({
      email: 'lock@uniportal.edu',
      password: 'CorrectPass1',
    });
    expect(lockedRes.status).toBe(423);
    expect(lockedRes.body.error.code).toBe('ACCOUNT_LOCKED');
  });

  it('supports forgot-password and reset-password flow', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Reset User',
      email: 'reset@uniportal.edu',
      password: 'Password123',
    });

    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'reset@uniportal.edu' });

    expect(forgotRes.status).toBe(200);
    const token = forgotRes.body.data.devResetToken;
    expect(token).toBeTruthy();

    const resetRes = await request(app).post('/api/v1/auth/reset-password').send({
      token,
      password: 'NewPassword456',
    });
    expect(resetRes.status).toBe(200);

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'reset@uniportal.edu',
      password: 'NewPassword456',
    });
    expect(loginRes.status).toBe(200);
  });

  it('enforces RBAC on admin routes and logs role updates', async () => {
    const adminHash = await bcrypt.hash('AdminPass123', 10);
    await User.create({
      name: 'Admin',
      email: 'admin@uniportal.edu',
      passwordHash: adminHash,
      role: 'admin',
    });

    const studentReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Student One',
      email: 's1@uniportal.edu',
      password: 'Password123',
    });
    const studentToken = studentReg.body.data.accessToken;
    const studentId = studentReg.body.data.user.id;

    // Student cannot access admin users
    const forbidden = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(forbidden.status).toBe(403);

    // Admin can login and promote student to teacher
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@uniportal.edu',
      password: 'AdminPass123',
    });
    const adminToken = adminLogin.body.data.accessToken;

    const promote = await request(app)
      .patch(`/api/v1/admin/users/${studentId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'teacher' });

    expect(promote.status).toBe(200);
    expect(promote.body.data.user.role).toBe('teacher');

    const audit = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(audit.status).toBe(200);
    expect(audit.body.data.items.length).toBeGreaterThanOrEqual(1);
    expect(audit.body.data.items[0].action).toBe('user_role_changed');
  });
});
