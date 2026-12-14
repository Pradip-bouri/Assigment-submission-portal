import { Router } from 'express';
import * as dashboardController from '../../controllers/dashboard.controller.js';
import { verifyJWT, authorize } from '../../middleware/auth.js';

const router = Router();

router.use(verifyJWT);
router.get('/student', authorize('student'), dashboardController.studentDashboard);
router.get('/teacher', authorize('teacher'), dashboardController.teacherDashboard);
router.get('/admin', authorize('admin'), dashboardController.adminDashboard);

export default router;
