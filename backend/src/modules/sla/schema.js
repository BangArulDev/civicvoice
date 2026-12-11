const { z } = require('zod');

const complaintIdParamSchema = z.object({
  id: z.string().uuid('Format ID aduan tidak valid'),
});

const updateStatusSchema = z.object({
  status: z.enum(['diterima', 'diproses', 'selesai'], {
    errorMap: () => ({
      message: "Status harus berupa 'diterima', 'diproses', atau 'selesai'",
    }),
  }),
  note: z.string().trim().max(500, 'Catatan progres maksimal 500 karakter').optional(),
});

const uploadEvidenceSchema = z.object({
  note: z.string().trim().max(500, 'Catatan bukti maksimal 500 karakter').optional(),
});

module.exports = {
  complaintIdParamSchema,
  updateStatusSchema,
  uploadEvidenceSchema,
};
