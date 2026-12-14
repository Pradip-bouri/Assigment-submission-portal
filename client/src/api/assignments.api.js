import { apiClient } from './client.js';

export const assignmentsApi = {
  listForCourse: (courseId) =>
    apiClient.get(`/courses/${courseId}/assignments`).then((r) => r.data.data),
  create: (courseId, formData) =>
    apiClient
      .post(`/courses/${courseId}/assignments`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data.data),
  getDetail: (id) => apiClient.get(`/assignments/${id}`).then((r) => r.data.data),
  update: (id, payload) => {
    const isFormData = payload instanceof FormData;
    return apiClient
      .patch(`/assignments/${id}`, payload, {
        headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : undefined,
      })
      .then((r) => r.data.data);
  },
  remove: (id, force = false) =>
    apiClient.delete(`/assignments/${id}`, { params: { force } }).then((r) => r.data.data),
  downloadAttachmentBlob: async (assignmentId, fileKey) => {
    const res = await apiClient.get(`/assignments/${assignmentId}/attachments/${fileKey}`, {
      responseType: 'blob',
    });
    return res.data;
  },
};
