import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { ApiError } from './errorHandler.js';

/**
 * Verifies the Bearer JWT access token and attaches the active user to req.user.
 */
export async function verifyJWT(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Authentication token is required');
    }

    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
    const user = await User.findOne({ _id: decoded.sub, isDeleted: false }).select('-passwordHash');

    if (!user) {
      throw new ApiError(401, 'UNAUTHORIZED', 'User account is no longer active');
    }

    req.user = user;
    return next();
  } catch (err) {
    if (err instanceof ApiError) {
      return next(err);
    }
    return next(new ApiError(401, 'INVALID_TOKEN', 'Authentication token is invalid or expired'));
  }
}

/**
 * Enforces role-based access control on protected routes.
 */
export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'UNAUTHORIZED', 'Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(403, 'FORBIDDEN', 'You do not have permission to perform this action')
      );
    }
    return next();
  };
}
