const { notFound } = require('../../common/errors');
const notifierRepository = require('./repository');

function toIsoString(value) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value;
}

function formatNotification(row) {
  return {
    id: parseInt(row.id, 10),
    type: row.type,
    title: row.title,
    body: row.body,
    complaintId: row.complaint_id || null,
    readAt: toIsoString(row.read_at),
    createdAt: toIsoString(row.created_at),
  };
}

/**
 * Membuat satu notifikasi dalam aplikasi (menerima client transaksi agar atomik).
 */
async function createNotification({ userId, type, title, body, complaintId = null }, client) {
  if (!userId) return null;
  const row = await notifierRepository.insertNotification(
    { userId, type, title, body, complaintId },
    client
  );
  return formatNotification(row);
}

/**
 * Membuat beberapa notifikasi sekaligus dalam transaksi yang sama.
 */
async function notifyMany(items, client) {
  const validItems = (items || []).filter((item) => Boolean(item && item.userId));
  if (validItems.length === 0) return [];

  const rows = await notifierRepository.insertManyNotifications(validItems, client);
  return rows.map(formatNotification);
}

/**
 * Mengirim notifikasi yang sama ke daftar userId unik (menghindari duplikasi penerima).
 */
async function notifyUsersUnique(userIds, { type, title, body, complaintId = null }, client) {
  const uniqueIds = [...new Set((userIds || []).filter(Boolean))];
  if (uniqueIds.length === 0) return [];

  const items = uniqueIds.map((userId) => ({
    userId,
    type,
    title,
    body,
    complaintId,
  }));
  return notifyMany(items, client);
}

/**
 * Mengirim notifikasi ke semua petugas aktif suatu SKPD.
 */
async function notifySkpd(skpdId, template, client) {
  if (!skpdId) return [];
  const userIds = await notifierRepository.findActiveUserIdsBySkpd(skpdId, client);
  return notifyUsersUnique(userIds, template, client);
}

/**
 * Mengirim notifikasi ke semua pengguna aktif dengan peran tertentu (mis. 'operator', 'admin').
 */
async function notifyRole(roleName, template, client) {
  const userIds = await notifierRepository.findActiveUserIdsByRole(roleName, client);
  return notifyUsersUnique(userIds, template, client);
}

/**
 * Mengambil ID pengguna aktif untuk kombinasi SKPD dan peran (digunakan oleh eskalasi SLA).
 */
async function getEscalationTargetUserIds(skpdId, client) {
  const [skpdUsers, operatorUsers, adminUsers] = await Promise.all([
    skpdId ? notifierRepository.findActiveUserIdsBySkpd(skpdId, client) : Promise.resolve([]),
    notifierRepository.findActiveUserIdsByRole('operator', client),
    notifierRepository.findActiveUserIdsByRole('admin', client),
  ]);

  return [...new Set([...skpdUsers, ...operatorUsers, ...adminUsers])];
}

async function listNotifications(userId, query) {
  const result = await notifierRepository.listUserNotifications({
    userId,
    page: query.page,
    limit: query.limit,
    unread: query.unread,
  });

  return {
    data: result.rows.map(formatNotification),
    page: query.page,
    limit: query.limit,
    total: result.total,
    unreadCount: result.unreadCount,
  };
}

async function markAsRead({ id, userId }) {
  const updated = await notifierRepository.markNotificationAsRead({ id, userId });
  if (!updated) {
    throw notFound('Notifikasi tidak ditemukan');
  }
  return formatNotification(updated);
}

module.exports = {
  createNotification,
  notifyMany,
  notifyUsersUnique,
  notifySkpd,
  notifyRole,
  getEscalationTargetUserIds,
  listNotifications,
  markAsRead,
};
