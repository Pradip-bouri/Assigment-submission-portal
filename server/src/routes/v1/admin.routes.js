import { Router } from 'express';
import * as userController from '../../controllers/user.controller.js';
import { verifyJWT, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  listUsersQuerySchema,
  updateRoleSchema,
  userIdParamsSchema,
  auditLogsQuerySchema,
} from '../../validators/user.validator.js';

const router = Router();

router.use(verifyJWT, authorize('admin'));
router.get('/users', validate(listUsersQuerySchema), userController.listUsers);
router.patch('/users/:id/role', validate(updateRoleSchema), userController.updateUserRole);
router.delete('/users/:id', validate(userIdParamsSchema), userController.deleteUser);
router.get('/audit-logs', validate(auditLogsQuerySchema), userController.listAuditLogs);

export default router;
