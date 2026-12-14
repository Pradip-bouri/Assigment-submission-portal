import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { ApiError } from '../middleware/errorHandler.js';
import * as notificationService from '../services/notification.service.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const data = await notificationService.listUserNotifications(req.user._id, { page, limit });
  return sendSuccess(res, data);
});

export const markRead = asyncHandler(async (req, res) => {
  const notif = await notificationService.markNotificationRead(req.params.id, req.user._id);
  if (!notif) {
    throw new ApiError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
  }
  return sendSuccess(res, { notification: notif });
});

export const markAllRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markAllNotificationsRead(req.user._id);
  return sendSuccess(res, result);
});
