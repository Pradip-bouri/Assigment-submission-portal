import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import * as userService from '../services/user.service.js';

export const getMe = asyncHandler(async (req, res) => {
  const user = await userService.getOwnProfile(req.user._id);
  return sendSuccess(res, { user });
});

export const updateMe = asyncHandler(async (req, res) => {
  const user = await userService.updateOwnProfile(req.user._id, req.body);
  return sendSuccess(res, { user });
});

export const listUsers = asyncHandler(async (req, res) => {
  const data = await userService.listUsers(req.query);
  return sendSuccess(res, data);
});

export const updateUserRole = asyncHandler(async (req, res) => {
  const user = await userService.updateUserRole(
    req.params.id,
    req.body.role,
    req.user._id,
    req.ip
  );
  return sendSuccess(res, { user });
});

export const deleteUser = asyncHandler(async (req, res) => {
  const result = await userService.softDeleteUser(req.params.id, req.user._id, req.ip);
  return sendSuccess(res, result);
});

export const listAuditLogs = asyncHandler(async (req, res) => {
  const data = await userService.listAuditLogs(req.query);
  return sendSuccess(res, data);
});
