import { Router } from 'express';
import * as submissionController from '../../controllers/submission.controller.js';
import * as gradeController from '../../controllers/grade.controller.js';
import { verifyJWT, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { submissionFileParamsSchema } from '../../validators/submission.validator.js';
import { gradeSubmissionSchema } from '../../validators/grade.validator.js';

const router = Router();

router.use(verifyJWT);
router.get(
  '/:id/files/:version/:fileKey',
  validate(submissionFileParamsSchema),
  submissionController.downloadSubmissionFile
);
router.put(
  '/:id/grade',
  authorize('teacher', 'admin'),
  validate(gradeSubmissionSchema),
  gradeController.gradeSubmission
);

export default router;
