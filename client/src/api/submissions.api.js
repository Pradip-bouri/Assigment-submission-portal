import { apiClient } from './client.js';

export const submissionsApi = {
  getMySubmission: (assignmentId) =>
    apiClient.get(`/assignments/${assignmentId}/submissions/me`).then((r) => r.data.data),

  submitWork: (assignmentId, formData, onProgress) =>
    apiClient
      .post(`/assignments/${assignmentId}/submissions`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total && onProgress) {
            onProgress(Math.round((evt.loaded * 100) / evt.total));
          }
        },
      })
      .then((r) => r.data.data),

  fetchFileBlob: async (submissionId, version, fileKey, inline = false) => {
    const res = await apiClient.get(`/submissions/${submissionId}/files/${version}/${fileKey}`, {
      params: { inline },
      responseType: 'blob',
    });
    return res.data;
  },
};
