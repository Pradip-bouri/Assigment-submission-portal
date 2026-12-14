import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import * as submissionService from '../services/submission.service.js';

export const submitWork = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const result = await submissionService.submitAssignment(
    req.params.id,
    req.files || [],
    req.body.notes,
    req.user,
    io
  );
  return sendSuccess(res, result, 201);
});

export const getMySubmission = asyncHandler(async (req, res) => {
  const data = await submissionService.getMySubmission(req.params.id, req.user);
  return sendSuccess(res, data);
});

export const downloadSubmissionFile = asyncHandler(async (req, res) => {
  const { file, stream } = await submissionService.getAuthorizedSubmissionFile(
    req.params.id,
    req.params.version,
    req.params.fileKey,
    req.user
  );
  const inline = req.query.inline === 'true';
  res.setHeader('Content-Type', file.mimeType);
  res.setHeader(
    'Content-Disposition',
    `${inline ? 'inline' : 'attachment'}; filename="${file.originalName}"`
  );
  return stream.pipe(res);
});
