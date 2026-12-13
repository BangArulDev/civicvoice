const { z } = require('zod');
const { PUBLIC_STATUSES } = require('./publicPolicy');

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD')
  .refine((val) => {
    const parsed = new Date(`${val}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(val);
  }, 'Tanggal tidak valid');

const optionalPositiveInt = z.coerce
  .number({ invalid_type_error: 'Parameter harus berupa angka bulat positif' })
  .int()
  .positive('Parameter harus berupa angka bulat positif')
  .optional();

function validateDateRange(data, ctx) {
  if (data.from && data.to && data.from > data.to) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['from'],
      message: 'Tanggal awal (from) tidak boleh lebih besar dari tanggal akhir (to)',
    });
  }
}

const heatmapQuerySchema = z
  .object({
    categoryId: optionalPositiveInt,
    skpdId: optionalPositiveInt,
    status: z
      .enum(PUBLIC_STATUSES, {
        errorMap: () => ({
          message: `Status publik harus salah satu dari: ${PUBLIC_STATUSES.join(', ')}`,
        }),
      })
      .optional(),
    from: dateStringSchema.optional(),
    to: dateStringSchema.optional(),
  })
  .superRefine(validateDateRange);

const summaryQuerySchema = z
  .object({
    from: dateStringSchema.optional(),
    to: dateStringSchema.optional(),
  })
  .superRefine(validateDateRange);

const listPublicComplaintsQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'Halaman minimal 1').default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'Limit minimal 1')
    .max(50, 'Batas maksimal 50 data per halaman')
    .default(20),
  categoryId: optionalPositiveInt,
  skpdId: optionalPositiveInt,
});

const publicComplaintIdParamSchema = z.object({
  id: z.string().uuid('Format ID aduan tidak valid'),
});

const exportCsvQuerySchema = z.object({
  categoryId: optionalPositiveInt,
  skpdId: optionalPositiveInt,
});

module.exports = {
  heatmapQuerySchema,
  summaryQuerySchema,
  listPublicComplaintsQuerySchema,
  publicComplaintIdParamSchema,
  exportCsvQuerySchema,
};
