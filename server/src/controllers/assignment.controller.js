import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import * as assignmentService from '../services/assignment.service.js';

export const listCourseAssignments = asyncHandler(async (req, res) => {
  const assignments = await assignmentService.listCourseAssignments(req.params.courseId, req.user);
  return sendSuccess(res, { assignments });
});

export const createAssignment = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const assignment = await assignmentService.createAssignment(
    req.params.courseId,
    req.body,
    req.files || [],
    req.user,
    io
  );
  return sendSuccess(res, { assignment }, 201);
});

export const getAssignmentDetail = asyncHandler(async (req, res) => {
  const data = await assignmentService.getAssignmentDetail(req.params.id, req.user);
  return sendSuccess(res, data);
});

export const updateAssignment = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const assignment = await assignmentService.updateAssignment(
    req.params.id,
    req.body,
    req.files || [],
    req.user,
    io
  );
  return sendSuccess(res, { assignment });
});

export const deleteAssignment = asyncHandler(async (req, res) => {
  const force = req.query.force === 'true';
  const result = await assignmentService.deleteAssignment(req.params.id, req.user, req.ip, { force });
  return sendSuccess(res, result);
});

export const downloadAttachment = asyncHandler(async (req, res) => {
  const { attachment, stream } = await assignmentService.getAuthorizedAttachment(
    req.params.id,
    req.params.fileKey,
    req.user
  );
  res.setHeader('Content-Type', attachment.mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${attachment.originalName}"`);
  return stream.pipe(res);
});
