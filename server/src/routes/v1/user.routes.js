import { Router } from 'express';
import * as userController from '../../controllers/user.controller.js';
import { verifyJWT } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { updateProfileSchema } from '../../validators/user.validator.js';

const router = Router();

router.use(verifyJWT);
router.get('/me', userController.getMe);
router.patch('/me', validate(updateProfileSchema), userController.updateMe);

export default router;
