import { Router } from 'express';
import * as assignmentController from '../../controllers/assignment.controller.js';
import * as submissionController from '../../controllers/submission.controller.js';
import * as gradeController from '../../controllers/grade.controller.js';
import { verifyJWT, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { uploadMemory } from '../../middleware/upload.js';
import { uploadLimiter } from '../../middleware/rateLimiter.js';
import {
  assignmentIdParamsSchema,
  attachmentDownloadParamsSchema,
  updateAssignmentSchema,
} from '../../validators/assignment.validator.js';
import {
  assignmentSubmissionParamsSchema,
  listSubmissionsQuerySchema,
  submitWorkSchema,
} from '../../validators/submission.validator.js';
import { assignmentGradeParamsSchema } from '../../validators/grade.validator.js';

const router = Router();

router.use(verifyJWT);

router.get('/:id', validate(assignmentIdParamsSchema), assignmentController.getAssignmentDetail);
router.patch(
  '/:id',
  authorize('teacher', 'admin'),
  uploadLimiter,
  uploadMemory.array('attachments', 5),
  validate(updateAssignmentSchema),
  assignmentController.updateAssignment
);
router.delete(
  '/:id',
  authorize('teacher', 'admin'),
  validate(assignmentIdParamsSchema),
  assignmentController.deleteAssignment
);
router.get(
  '/:id/attachments/:fileKey',
  validate(attachmentDownloadParamsSchema),
  assignmentController.downloadAttachment
);

router.post(
  '/:id/submissions',
  authorize('student'),
  uploadLimiter,
  uploadMemory.array('files', 10),
  validate(submitWorkSchema),
  submissionController.submitWork
);
router.get(
  '/:id/submissions/me',
  authorize('student'),
  validate(assignmentSubmissionParamsSchema),
  submissionController.getMySubmission
);
router.get(
  '/:id/submissions',
  authorize('teacher', 'admin'),
  validate(listSubmissionsQuerySchema),
  gradeController.listSubmissions
);
router.get(
  '/:id/submissions/download-zip',
  authorize('teacher', 'admin'),
  validate(assignmentGradeParamsSchema),
  gradeController.downloadBulkZip
);
router.patch(
  '/:id/grades/publish',
  authorize('teacher', 'admin'),
  validate(assignmentGradeParamsSchema),
  gradeController.publishGrades
);
router.get(
  '/:id/grades/export',
  authorize('teacher', 'admin'),
  validate(assignmentGradeParamsSchema),
  gradeController.exportCsv
);

export default router;
