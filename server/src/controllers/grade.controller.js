import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import * as gradeService from '../services/grade.service.js';

export const listSubmissions = asyncHandler(async (req, res) => {
  const data = await gradeService.listAssignmentSubmissions(req.params.id, req.query, req.user);
  return sendSuccess(res, data);
});

export const gradeSubmission = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const data = await gradeService.gradeSubmission(
    req.params.id,
    req.body,
    req.user,
    req.ip,
    io
  );
  return sendSuccess(res, data);
});

export const publishGrades = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const data = await gradeService.publishAssignmentGrades(req.params.id, req.user, req.ip, io);
  return sendSuccess(res, data);
});

export const exportCsv = asyncHandler(async (req, res) => {
  const { filename, csv } = await gradeService.exportGradesCsv(req.params.id, req.user);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.send(csv);
});

export const downloadBulkZip = asyncHandler(async (req, res) => {
  return gradeService.streamBulkSubmissionsZip(req.params.id, req.user, res);
});
