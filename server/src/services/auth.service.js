import crypto from 'crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { ApiError } from '../middleware/errorHandler.js';
import { sendEmail } from './email.service.js';

const BCRYPT_ROUNDS = 10;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function safeEqualHex(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

export function serializeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    rollNumber: user.rollNumber || '',
    department: user.department || '',
    semester: user.semester ?? null,
    createdAt: user.createdAt,
  };
}

function signAccessToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  });
}

function signRefreshToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), jti: crypto.randomUUID() },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.JWT_REFRESH_EXPIRES_IN }
  );
}

async function issueSessionTokens(user) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  user.refreshTokenHash = hashToken(refreshToken);
  await user.save();
  return { accessToken, refreshToken, user: serializeUser(user) };
}

export async function registerUser(payload) {
  const existing = await User.findOne({ email: payload.email });
  if (existing) {
    throw new ApiError(409, 'EMAIL_IN_USE', 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(payload.password, BCRYPT_ROUNDS);
  const user = await User.create({
    name: payload.name,
    email: payload.email,
    passwordHash,
    role: payload.role || 'student',
    rollNumber: payload.rollNumber || '',
    department: payload.department || '',
    semester: payload.semester ?? null,
  });

  return issueSessionTokens(user);
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email, isDeleted: false }).select('+passwordHash');
  if (!user) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  if (user.lockUntil && user.lockUntil > new Date()) {
    const minutesLeft = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000);
    throw new ApiError(
      423,
      'ACCOUNT_LOCKED',
      `Account is temporarily locked due to repeated failed attempts. Try again in ${minutesLeft} minute(s).`
    );
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    user.failedLoginAttempts += 1;
    if (user.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
      user.lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
    }
    await user.save();
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  return issueSessionTokens(user);
}

export async function refreshSession(refreshToken) {
  if (!refreshToken) {
    throw new ApiError(401, 'MISSING_REFRESH_TOKEN', 'Refresh token is missing');
  }

  let decoded;
  try {
    decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET);
  } catch {
    throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is invalid or expired');
  }

  const user = await User.findOne({ _id: decoded.sub, isDeleted: false }).select('+refreshTokenHash');
  if (!user || !user.refreshTokenHash) {
    throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Session has expired, please log in again');
  }

  const incomingHash = hashToken(refreshToken);
  if (!safeEqualHex(incomingHash, user.refreshTokenHash)) {
    user.refreshTokenHash = null;
    await user.save();
    throw new ApiError(401, 'REFRESH_TOKEN_REUSE', 'Refresh token is no longer valid');
  }

  return issueSessionTokens(user);
}

export async function logoutUser(refreshToken) {
  if (!refreshToken) return;
  try {
    const decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET);
    await User.updateOne({ _id: decoded.sub }, { $set: { refreshTokenHash: null } });
  } catch {
    // Ignore expired/invalid token on logout
  }
}

export async function forgotPassword(email) {
  const user = await User.findOne({ email, isDeleted: false });
  if (!user) {
    return { sent: true };
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  user.resetPasswordTokenHash = hashToken(rawToken);
  user.resetPasswordExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
  await user.save();

  const resetUrl = `${env.CLIENT_URL}/reset-password?token=${rawToken}`;
  await sendEmail({
    to: user.email,
    subject: 'Password Reset Request — University Assignment Portal',
    text: `Hello ${user.name},\n\nUse the following link to reset your password (valid for 1 hour): ${resetUrl}\n\nIf you did not request this, please ignore this email.`,
  });

  return { sent: true, ...(env.isTest ? { devResetToken: rawToken } : {}) };
}

export async function resetPassword({ token, password }) {
  const tokenHash = hashToken(token);
  const user = await User.findOne({
    resetPasswordTokenHash: tokenHash,
    resetPasswordExpiresAt: { $gt: new Date() },
    isDeleted: false,
  }).select('+passwordHash +resetPasswordTokenHash +resetPasswordExpiresAt');

  if (!user) {
    throw new ApiError(400, 'INVALID_RESET_TOKEN', 'Password reset token is invalid or expired');
  }

  user.passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  user.resetPasswordTokenHash = null;
  user.resetPasswordExpiresAt = null;
  user.refreshTokenHash = null;
  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  await user.save();

  return { reset: true };
}
