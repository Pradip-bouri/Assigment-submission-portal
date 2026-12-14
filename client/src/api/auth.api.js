import { apiClient } from './client.js';

export const authApi = {
  register: (data) => apiClient.post('/auth/register', data).then((r) => r.data.data),
  login: (data) => apiClient.post('/auth/login', data).then((r) => r.data.data),
  refresh: () => apiClient.post('/auth/refresh').then((r) => r.data.data),
  logout: () => apiClient.post('/auth/logout').then((r) => r.data.data),
  forgotPassword: (email) =>
    apiClient.post('/auth/forgot-password', { email }).then((r) => r.data.data),
  resetPassword: (data) => apiClient.post('/auth/reset-password', data).then((r) => r.data.data),
  getProfile: () => apiClient.get('/users/me').then((r) => r.data.data),
  updateProfile: (data) => apiClient.patch('/users/me', data).then((r) => r.data.data),
  listAdminUsers: (params) => apiClient.get('/admin/users', { params }).then((r) => r.data.data),
  updateUserRole: (id, role) =>
    apiClient.patch(`/admin/users/${id}/role`, { role }).then((r) => r.data.data),
  deleteUser: (id) => apiClient.delete(`/admin/users/${id}`).then((r) => r.data.data),
  listAuditLogs: (params) => apiClient.get('/admin/audit-logs', { params }).then((r) => r.data.data),
};
