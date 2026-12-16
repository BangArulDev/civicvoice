const { z } = require('zod');

const registerSchema = z.object({
  email: z.string().email('Format alamat email tidak valid').max(255, 'Email maksimal 255 karakter'),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter').max(128, 'Kata sandi maksimal 128 karakter'),
  fullName: z.string().min(1, 'Nama lengkap wajib diisi').max(150, 'Nama lengkap maksimal 150 karakter'),
});

const loginSchema = z.object({
  email: z.string().email('Format alamat email tidak valid').max(255, 'Email maksimal 255 karakter'),
  password: z.string().min(1, 'Kata sandi wajib diisi').max(128, 'Kata sandi maksimal 128 karakter'),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token wajib disertakan').max(512, 'Refresh token tidak valid'),
});

module.exports = {
  registerSchema,
  loginSchema,
  refreshSchema,
};
