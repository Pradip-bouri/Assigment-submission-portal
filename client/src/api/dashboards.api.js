import { apiClient } from './client.js';

export const dashboardsApi = {
  getStudent: () => apiClient.get('/dashboards/student').then((r) => r.data.data),
  getTeacher: () => apiClient.get('/dashboards/teacher').then((r) => r.data.data),
  getAdmin: () => apiClient.get('/dashboards/admin').then((r) => r.data.data),
};
