import { apiClient } from './client.js';

export const notificationsApi = {
  list: (params) => apiClient.get('/notifications', { params }).then((r) => r.data.data),
  markRead: (id) => apiClient.patch(`/notifications/${id}/read`).then((r) => r.data.data),
  markAllRead: () => apiClient.patch('/notifications/read-all').then((r) => r.data.data),
};
