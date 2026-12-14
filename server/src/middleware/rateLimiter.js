import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const buildHandler = (message) => (_req, res) => {
  return res.status(429).json({
    success: false,
    data: null,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message,
    },
  });
};

export const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.isTest ? 10000 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  handler: buildHandler('Too many requests, please try again later.'),
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.isTest ? 500 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: buildHandler('Too many authentication attempts, please try again after 15 minutes.'),
});

export const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.isTest ? 500 : 40,
  standardHeaders: true,
  legacyHeaders: false,
  handler: buildHandler('Too many upload requests, please wait before submitting again.'),
});
