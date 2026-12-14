import { apiClient } from './client.js';

export const coursesApi = {
  list: () => apiClient.get('/courses').then((r) => r.data.data),
  create: (data) => apiClient.post('/courses', data).then((r) => r.data.data),
  getDetail: (id) => apiClient.get(`/courses/${id}`).then((r) => r.data.data),
  update: (id, data) => apiClient.patch(`/courses/${id}`, data).then((r) => r.data.data),
  remove: (id) => apiClient.delete(`/courses/${id}`).then((r) => r.data.data),
  joinByCode: (joinCode) => apiClient.post('/courses/join', { joinCode }).then((r) => r.data.data),
  inviteStudent: (id, email) =>
    apiClient.post(`/courses/${id}/invite`, { email }).then((r) => r.data.data),
  postAnnouncement: (id, data) =>
    apiClient.post(`/courses/${id}/announcements`, data).then((r) => r.data.data),
};
