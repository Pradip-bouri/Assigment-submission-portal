import { Router } from 'express';
import * as courseController from '../../controllers/course.controller.js';
import * as assignmentController from '../../controllers/assignment.controller.js';
import { verifyJWT, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { uploadMemory } from '../../middleware/upload.js';
import { uploadLimiter } from '../../middleware/rateLimiter.js';
import {
  courseIdParamsSchema,
  createCourseSchema,
  updateCourseSchema,
  joinCourseSchema,
  inviteStudentSchema,
  createAnnouncementSchema,
} from '../../validators/course.validator.js';
import {
  courseIdAssignmentParamsSchema,
  createAssignmentSchema,
} from '../../validators/assignment.validator.js';

const router = Router();

router.use(verifyJWT);

router.get('/', courseController.listCourses);
router.post('/', authorize('teacher', 'admin'), validate(createCourseSchema), courseController.createCourse);
router.post('/join', authorize('student'), validate(joinCourseSchema), courseController.joinCourse);

router.get('/:id', validate(courseIdParamsSchema), courseController.getCourseDetail);
router.patch('/:id', authorize('teacher', 'admin'), validate(updateCourseSchema), courseController.updateCourse);
router.delete('/:id', authorize('teacher', 'admin'), validate(courseIdParamsSchema), courseController.deleteCourse);
router.post(
  '/:id/invite',
  authorize('teacher', 'admin'),
  validate(inviteStudentSchema),
  courseController.inviteStudent
);
router.post(
  '/:id/announcements',
  authorize('teacher', 'admin'),
  validate(createAnnouncementSchema),
  courseController.createAnnouncement
);

router.get(
  '/:courseId/assignments',
  validate(courseIdAssignmentParamsSchema),
  assignmentController.listCourseAssignments
);
router.post(
  '/:courseId/assignments',
  authorize('teacher', 'admin'),
  uploadLimiter,
  uploadMemory.array('attachments', 5),
  validate(createAssignmentSchema),
  assignmentController.createAssignment
);

export default router;
