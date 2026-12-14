import { Notification } from '../models/Notification.js';

/**
 * Creates a single in-app notification and emits it over Socket.io if connected.
 */
export async function createNotification({ recipient, type, title, message, link = '', io = null }) {
  const notif = await Notification.create({
    recipient,
    type,
    title,
    message,
    link,
  });

  if (io) {
    io.to(`user:${recipient.toString()}`).emit('notification:new', notif);
  }
  return notif;
}

/**
 * Bulk-inserts notifications for multiple recipients and emits real-time events.
 */
export async function createBulkNotifications({ recipients, type, title, message, link = '', io = null }) {
  if (!recipients || recipients.length === 0) return [];
  const docs = recipients.map((recipient) => ({
    recipient,
    type,
    title,
    message,
    link,
  }));
  const created = await Notification.insertMany(docs);
  if (io) {
    created.forEach((notif) => {
      io.to(`user:${notif.recipient.toString()}`).emit('notification:new', notif);
    });
  }
  return created;
}

export async function listUserNotifications(userId, { page = 1, limit = 20 } = {}) {
  const skip = (page - 1) * limit;
  const [items, total, unreadCount] = await Promise.all([
    Notification.find({ recipient: userId }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments({ recipient: userId }),
    Notification.countDocuments({ recipient: userId, isRead: false }),
  ]);

  return {
    items,
    unreadCount,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function markNotificationRead(notificationId, userId) {
  const notif = await Notification.findOneAndUpdate(
    { _id: notificationId, recipient: userId },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true }
  );
  return notif;
}

export async function markAllNotificationsRead(userId) {
  await Notification.updateMany(
    { recipient: userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return { markedAll: true };
}

