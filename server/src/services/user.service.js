import { User } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';
import { ApiError } from '../middleware/errorHandler.js';
import { serializeUser } from './auth.service.js';
import { logAudit } from './audit.service.js';

export async function getOwnProfile(userId) {
  const user = await User.findOne({ _id: userId, isDeleted: false });
  if (!user) throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');
  return serializeUser(user);
}

export async function updateOwnProfile(userId, updates) {
  const allowed = {};
  if (updates.name !== undefined) allowed.name = updates.name;
  if (updates.rollNumber !== undefined) allowed.rollNumber = updates.rollNumber;
  if (updates.department !== undefined) allowed.department = updates.department;
  if (updates.semester !== undefined) allowed.semester = updates.semester;

  const user = await User.findOneAndUpdate(
    { _id: userId, isDeleted: false },
    { $set: allowed },
    { new: true, runValidators: true }
  );

  if (!user) throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');
  return serializeUser(user);
}

export async function listUsers({ page = 1, limit = 20, role = '', search = '' }) {
  const filter = { isDeleted: false };
  if (role) filter.role = role;
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { email: { $regex: escaped, $options: 'i' } },
      { rollNumber: { $regex: escaped, $options: 'i' } },
    ];
  }

  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  return {
    items: users.map(serializeUser),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function updateUserRole(targetUserId, newRole, actorId, ipAddress) {
  if (targetUserId === actorId.toString()) {
    throw new ApiError(400, 'SELF_ROLE_CHANGE', 'Admins cannot change their own role');
  }

  const user = await User.findOne({ _id: targetUserId, isDeleted: false });
  if (!user) throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');

  const previousRole = user.role;
  user.role = newRole;
  await user.save();

  await logAudit({
    actor: actorId,
    action: 'user_role_changed',
    entityType: 'User',
    entityId: user._id,
    metadata: { previousRole, newRole, email: user.email },
    ipAddress,
  });

  return serializeUser(user);
}

export async function softDeleteUser(targetUserId, actorId, ipAddress) {
  if (targetUserId === actorId.toString()) {
    throw new ApiError(400, 'SELF_DELETE', 'Admins cannot delete their own account');
  }

  const user = await User.findOne({ _id: targetUserId, isDeleted: false });
  if (!user) throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');

  user.isDeleted = true;
  user.deletedAt = new Date();
  user.refreshTokenHash = null;
  await user.save();

  await logAudit({
    actor: actorId,
    action: 'user_deleted',
    entityType: 'User',
    entityId: user._id,
    metadata: { email: user.email, role: user.role },
    ipAddress,
  });

  return { deleted: true, id: user._id.toString() };
}

export async function listAuditLogs({ page = 1, limit = 25, entityType = '' }) {
  const filter = {};
  if (entityType) filter.entityType = entityType;

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .populate('actor', 'name email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    AuditLog.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}
