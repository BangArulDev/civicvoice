const { z } = require('zod');

const complaintIdParamSchema = z.object({
  id: z.string().uuid('Format ID aduan tidak valid'),
});

const getTriageQueueQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'Halaman minimal 1').default(1),
  limit: z.coerce.number().int().min(1).max(100, 'Batas maksimal 100 data per halaman').default(20),
});

const verifyComplaintSchema = z
  .object({
    action: z.enum(['verify', 'reject'], {
      errorMap: () => ({ message: "Aksi harus berupa 'verify' atau 'reject'" }),
    }),
    categoryId: z.coerce
      .number({ invalid_type_error: 'Kategori aduan harus berupa angka' })
      .int()
      .positive('Kategori aduan tidak valid')
      .optional(),
    priority: z.coerce
      .number({ invalid_type_error: 'Prioritas harus berupa angka' })
      .int()
      .refine((val) => [1, 2, 3].includes(val), {
        message: 'Prioritas harus bernilai 1 (rendah), 2 (sedang), atau 3 (tinggi)',
      })
      .optional(),
    reason: z.string().trim().max(500, 'Alasan maksimal 500 karakter').optional(),
  })
  .superRefine((data, ctx) => {
    // Jika menolak aduan, alasan wajib diisi dan tidak boleh kosong
    if (data.action === 'reject' && (!data.reason || data.reason.length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['reason'],
        message: 'Alasan penolakan wajib diisi ketika action bernilai reject',
      });
    }
  });

const dispositionSchema = z.object({
  skpdId: z.coerce
    .number({ invalid_type_error: 'ID SKPD tujuan harus berupa angka' })
    .int()
    .positive('ID SKPD tujuan tidak valid'),
  note: z.string().trim().max(500, 'Catatan disposisi maksimal 500 karakter').optional(),
});

const returnComplaintSchema = z.object({
  reason: z
    .string({ required_error: 'Alasan pengembalian wajib diisi' })
    .trim()
    .min(1, 'Alasan pengembalian wajib diisi')
    .max(500, 'Alasan pengembalian maksimal 500 karakter'),
});

const listSkpdTasksQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'Halaman minimal 1').default(1),
  limit: z.coerce.number().int().min(1).max(100, 'Batas maksimal 100 data per halaman').default(20),
  status: z
    .enum(['baru', 'diverifikasi', 'ditolak', 'didisposisi', 'diterima', 'diproses', 'selesai'])
    .optional(),
});

module.exports = {
  complaintIdParamSchema,
  getTriageQueueQuerySchema,
  verifyComplaintSchema,
  dispositionSchema,
  returnComplaintSchema,
  listSkpdTasksQuerySchema,
};
