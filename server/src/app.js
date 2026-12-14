import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import mongoSanitize from 'express-mongo-sanitize';
import xss from 'xss-clean';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';

import { env } from './config/env.js';
import { swaggerSpec } from './config/swagger.js';
import { generalLimiter } from './middleware/rateLimiter.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import { sendSuccess } from './utils/apiResponse.js';

import authRoutes from './routes/v1/auth.routes.js';
import userRoutes from './routes/v1/user.routes.js';
import adminRoutes from './routes/v1/admin.routes.js';
import courseRoutes from './routes/v1/course.routes.js';
import assignmentRoutes from './routes/v1/assignment.routes.js';
import submissionRoutes from './routes/v1/submission.routes.js';
import notificationRoutes from './routes/v1/notification.routes.js';
import dashboardRoutes from './routes/v1/dashboard.routes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
    })
  );
  app.use(generalLimiter);

  if (!env.isTest) {
    app.use(morgan('dev'));
  }

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(cookieParser());
  app.use(mongoSanitize());
  app.use(xss());

  app.get('/api/v1/health', (_req, res) => {
    return sendSuccess(res, {
      status: 'ok',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/users', userRoutes);
  app.use('/api/v1/admin', adminRoutes);
  app.use('/api/v1/courses', courseRoutes);
  app.use('/api/v1/assignments', assignmentRoutes);
  app.use('/api/v1/submissions', submissionRoutes);
  app.use('/api/v1/notifications', notificationRoutes);
  app.use('/api/v1/dashboards', dashboardRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
