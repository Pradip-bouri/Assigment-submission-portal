import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { createApp } from './app.js';
import { seedIfEmpty } from './seeds/seed.js';
import { startDeadlineReminderJob } from './jobs/deadlineReminder.job.js';

async function bootstrap() {
  const { inMemory } = await connectDB();
  if (inMemory && env.isDev) {
    await seedIfEmpty();
  }

  const app = createApp();
  const httpServer = http.createServer(app);

  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.CLIENT_URL,
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Unauthorized'));
    try {
      const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
      socket.userId = decoded.sub;
      socket.join(`user:${decoded.sub}`);
      return next();
    } catch {
      return next(new Error('Invalid token'));
    }
  });

  app.set('io', io);
  const reminderTask = startDeadlineReminderJob(io);

  httpServer.listen(env.PORT, () => {
    console.log(`Server running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
    console.log(`Swagger docs available at http://localhost:${env.PORT}/api/docs`);
  });

  const shutdown = async () => {
    console.log('Shutting down server...');
    reminderTask.stop();
    httpServer.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
