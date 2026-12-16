const { z } = require('zod');

// Mengubah string kosong dari query string menjadi undefined agar filter opsional aman dipakai
function emptyToUndefined(val) {
  if (val === undefined || val === null) return undefined;
  if (typeof val === 'string' && val.trim() === '') return undefined;
  return val;
}

const dateOrDateTimeSchema = z
  .string()
  .trim()
  .refine((val) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
      const parsed = new Date(`${val}T00:00:00Z`);
      return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(val);
    }
    const parsed = new Date(val);
    return !Number.isNaN(parsed.getTime());
  }, 'Format tanggal harus YYYY-MM-DD atau ISO date-time yang valid');

const userIdParamSchema = z.object({
  id: z.string().uuid('Format ID pengguna tidak valid'),
});

const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'Halaman minimal 1').default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'Limit minimal 1')
    .max(100, 'Batas maksimal 100 data per halaman')
    .default(20),
  role: z.preprocess(
    emptyToUndefined,
    z
      .enum(['warga', 'operator', 'skpd', 'admin'], {
        errorMap: () => ({ message: 'Peran harus warga, operator, skpd, atau admin' }),
      })
      .optional()
  ),
  isActive: z.preprocess(
    emptyToUndefined,
    z
      .enum(['true', 'false'], {
        errorMap: () => ({ message: 'isActive harus bernilai true atau false' }),
      })
      .transform((val) => val === 'true')
      .optional()
  ),
  q: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(100, 'Kata kunci pencarian maksimal 100 karakter').optional()
  ),
});

const createUserSchema = z
  .object({
    email: z
      .string({ required_error: 'Email wajib diisi' })
      .trim()
      .email('Format alamat email tidak valid')
      .max(255, 'Email maksimal 255 karakter'),
    password: z
      .string({ required_error: 'Kata sandi wajib diisi' })
      .min(8, 'Kata sandi minimal 8 karakter')
      .max(128, 'Kata sandi maksimal 128 karakter'),
    fullName: z
      .string({ required_error: 'Nama lengkap wajib diisi' })
      .trim()
      .min(1, 'Nama lengkap wajib diisi')
      .max(150, 'Nama lengkap maksimal 150 karakter'),
    role: z.enum(['operator', 'skpd', 'admin'], {
      errorMap: () => ({ message: 'Peran harus operator, skpd, atau admin' }),
    }),
    skpdId: z
      .number({ invalid_type_error: 'ID SKPD harus berupa angka' })
      .int('ID SKPD harus berupa bilangan bulat')
      .positive('ID SKPD tidak valid')
      .nullable()
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.role === 'skpd' && (data.skpdId === undefined || data.skpdId === null)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['skpdId'],
        message: 'SKPD wajib dipilih untuk peran skpd',
      });
    }

    if (data.role !== 'skpd' && data.skpdId !== undefined && data.skpdId !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['skpdId'],
        message: 'skpdId hanya boleh diisi untuk peran skpd',
      });
    }
  });

const updateUserSchema = z
  .object({
    role: z
      .enum(['warga', 'operator', 'skpd', 'admin'], {
        errorMap: () => ({ message: 'Peran harus warga, operator, skpd, atau admin' }),
      })
      .optional(),
    skpdId: z
      .number({ invalid_type_error: 'ID SKPD harus berupa angka' })
      .int('ID SKPD harus berupa bilangan bulat')
      .positive('ID SKPD tidak valid')
      .nullable()
      .optional(),
    isActive: z
      .boolean({ invalid_type_error: 'isActive harus berupa boolean' })
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.role === undefined &&
      data.skpdId === undefined &&
      data.isActive === undefined
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [],
        message: 'Minimal satu field (role, skpdId, atau isActive) wajib diisi',
      });
    }
  });

const listAuditLogsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1, 'Halaman minimal 1').default(1),
    limit: z.coerce
      .number()
      .int()
      .min(1, 'Limit minimal 1')
      .max(100, 'Batas maksimal 100 data per halaman')
      .default(20),
    action: z.preprocess(
      emptyToUndefined,
      z.string().trim().max(100, 'Filter action maksimal 100 karakter').optional()
    ),
    userId: z.preprocess(
      emptyToUndefined,
      z.string().uuid('Format userId harus UUID yang valid').optional()
    ),
    from: z.preprocess(emptyToUndefined, dateOrDateTimeSchema.optional()),
    to: z.preprocess(emptyToUndefined, dateOrDateTimeSchema.optional()),
  })
  .superRefine((data, ctx) => {
    if (data.from && data.to) {
      const fromTime = /^\d{4}-\d{2}-\d{2}$/.test(data.from)
        ? new Date(`${data.from}T00:00:00Z`).getTime()
        : new Date(data.from).getTime();
      const toTime = /^\d{4}-\d{2}-\d{2}$/.test(data.to)
        ? new Date(`${data.to}T23:59:59.999Z`).getTime()
        : new Date(data.to).getTime();

      if (fromTime > toTime) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['from'],
          message: 'Tanggal awal (from) tidak boleh lebih besar dari tanggal akhir (to)',
        });
      }
    }
  });

module.exports = {
  userIdParamSchema,
  listUsersQuerySchema,
  createUserSchema,
  updateUserSchema,
  listAuditLogsQuerySchema,
};
