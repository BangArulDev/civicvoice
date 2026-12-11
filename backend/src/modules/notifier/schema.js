const { z } = require('zod');

const listNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'Halaman minimal 1').default(1),
  limit: z.coerce.number().int().min(1).max(100, 'Batas maksimal 100 data per halaman').default(20),
  unread: z
    .preprocess((val) => {
      if (val === 'true' || val === true || val === '1' || val === 1) return true;
      return false;
    }, z.boolean())
    .default(false),
});

const notificationIdParamSchema = z.object({
  id: z.coerce
    .number({ invalid_type_error: 'ID notifikasi harus berupa angka' })
    .int()
    .positive('ID notifikasi tidak valid'),
});

module.exports = {
  listNotificationsQuerySchema,
  notificationIdParamSchema,
};
