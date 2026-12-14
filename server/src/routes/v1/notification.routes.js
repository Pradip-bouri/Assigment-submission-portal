import { Router } from 'express';
import { z } from 'zod';
import * as notificationController from '../../controllers/notification.controller.js';
import { verifyJWT } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';

const router = Router();
const idParams = {
  params: z.object({ id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid notification ID') }),
};

router.use(verifyJWT);
router.get('/', notificationController.listNotifications);
router.patch('/read-all', notificationController.markAllRead);
router.patch('/:id/read', validate(idParams), notificationController.markRead);

export default router;
