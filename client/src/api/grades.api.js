import { apiClient } from './client.js';

export const gradesApi = {
  listSubmissions: (assignmentId, params) =>
    apiClient.get(`/assignments/${assignmentId}/submissions`, { params }).then((r) => r.data.data),

  gradeSubmission: (submissionId, payload) =>
    apiClient.put(`/submissions/${submissionId}/grade`, payload).then((r) => r.data.data),

  publishAllGrades: (assignmentId) =>
    apiClient.patch(`/assignments/${assignmentId}/grades/publish`).then((r) => r.data.data),

  exportCsvBlob: async (assignmentId) => {
    const res = await apiClient.get(`/assignments/${assignmentId}/grades/export`, {
      responseType: 'blob',
    });
    return res.data;
  },

  downloadZipBlob: async (assignmentId) => {
    const res = await apiClient.get(`/assignments/${assignmentId}/submissions/download-zip`, {
      responseType: 'blob',
    });
    return res.data;
  },
};
