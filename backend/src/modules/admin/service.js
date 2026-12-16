const bcrypt = require('bcryptjs');
const pool = require('../../db/pool');
const { conflict, notFound, validationError } = require('../../common/errors');
const adminRepository = require('./repository');

const BCRYPT_COST = 12;

function formatUser(row) {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    skpdId: row.skpd_id || null,
    skpdName: row.skpd_name || null,
    isActive: row.is_active,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  };
}

function formatAuditLog(row) {
  return {
    id: parseInt(row.id, 10),
    userId: row.user_id || null,
    userName: row.user_name || null,
    action: row.action,
    entity: row.entity || null,
    entityId: row.entity_id || null,
    ip: row.ip || null,
    details: row.details || null,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  };
}

async function listUsers({ page = 1, limit = 20, role = null, isActive = undefined, q = null }) {
  const result = await adminRepository.listUsers({ page, limit, role, isActive, q });
  return {
    data: result.rows.map(formatUser),
    page,
    limit,
    total: result.total,
  };
}

async function listAuditLogs({
  page = 1,
  limit = 20,
  action = null,
  userId = null,
  from = null,
  to = null,
}) {
  const result = await adminRepository.listAuditLogs({
    page,
    limit,
    action,
    userId,
    from,
    to,
  });
  return {
    data: result.rows.map(formatAuditLog),
    page,
    limit,
    total: result.total,
  };
}

async function createUser({ email, password, fullName, role, skpdId, actorId, ip }) {
  const normalizedEmail = email.trim().toLowerCase();

  // Validasi awal sebelum hashing bcrypt agar input salah tidak membebani CPU
  const existingUser = await adminRepository.findUserByEmail(pool, normalizedEmail);
  if (existingUser) {
    throw conflict('Email sudah terdaftar');
  }

  const roleRow = await adminRepository.findRoleByName(pool, role);
  if (!roleRow) {
    throw validationError('Validasi data input gagal', [
      { field: 'role', issue: 'Peran tidak ditemukan' },
    ]);
  }

  let resolvedSkpdId = null;
  if (role === 'skpd') {
    const skpdRow = await adminRepository.findActiveSkpdById(pool, skpdId);
    if (!skpdRow) {
      throw validationError('Validasi data input gagal', [
        { field: 'skpdId', issue: 'SKPD tidak ditemukan atau tidak aktif' },
      ]);
    }
    resolvedSkpdId = skpdRow.id;
  }

  // Hash kata sandi dengan bcryptjs cost 12 sebelum membuka transaksi DB
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    let insertedUser;
    try {
      insertedUser = await adminRepository.insertUser(client, {
        email: normalizedEmail,
        passwordHash,
        fullName: fullName.trim(),
        roleId: roleRow.id,
        skpdId: resolvedSkpdId,
      });
    } catch (dbErr) {
      if (dbErr && dbErr.code === '23505') {
        throw conflict('Email sudah terdaftar');
      }
      throw dbErr;
    }

    await adminRepository.insertAuditLog(client, {
      userId: actorId,
      action: 'user.created',
      entity: 'user',
      entityId: insertedUser.id,
      ip,
      details: {
        email: insertedUser.email,
        fullName: insertedUser.full_name,
        role: insertedUser.role,
        skpdId: insertedUser.skpd_id || null,
        isActive: insertedUser.is_active,
      },
    });

    await client.query('COMMIT');
    return formatUser(insertedUser);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function updateUser({ targetUserId, actorId, role, skpdId, isActive, ip }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Serialisasikan mutasi akun admin agar pemeriksaan admin aktif terakhir bebas race condition & deadlock
    await adminRepository.acquireAdminMutationLock(client);

    const existing = await adminRepository.findUserByIdForUpdate(client, targetUserId);
    if (!existing) {
      throw notFound('Pengguna tidak ditemukan');
    }

    const nextRole = role !== undefined ? role : existing.role;
    const nextIsActive = isActive !== undefined ? isActive : existing.is_active;

    let nextSkpdId = null;
    if (nextRole === 'skpd') {
      const candidateSkpdId = skpdId !== undefined ? skpdId : existing.skpd_id;
      if (candidateSkpdId === null || candidateSkpdId === undefined) {
        throw validationError('Validasi data input gagal', [
          { field: 'skpdId', issue: 'SKPD wajib dipilih untuk peran skpd' },
        ]);
      }

      const skpdRow = await adminRepository.findActiveSkpdById(client, candidateSkpdId);
      if (!skpdRow) {
        throw validationError('Validasi data input gagal', [
          { field: 'skpdId', issue: 'SKPD tidak ditemukan atau tidak aktif' },
        ]);
      }
      nextSkpdId = skpdRow.id;
    } else if (skpdId !== undefined && skpdId !== null) {
      throw validationError('Validasi data input gagal', [
        { field: 'skpdId', issue: 'skpdId hanya boleh diisi untuk peran skpd' },
      ]);
    }

    // Aturan keamanan: admin tidak boleh menonaktifkan atau menurunkan perannya sendiri
    if (targetUserId === actorId) {
      if (nextIsActive === false) {
        throw conflict('Admin tidak dapat menonaktifkan akun dirinya sendiri');
      }
      if (existing.role === 'admin' && nextRole !== 'admin') {
        throw conflict('Admin tidak dapat menurunkan peran dirinya sendiri');
      }
    }

    // Aturan keamanan: dilarang menghilangkan admin aktif terakhir
    const willRemoveActiveAdmin =
      existing.role === 'admin' &&
      existing.is_active === true &&
      (nextRole !== 'admin' || nextIsActive === false);

    if (willRemoveActiveAdmin) {
      const activeAdmins = await adminRepository.lockActiveAdminsForUpdate(client);
      if (activeAdmins.length <= 1) {
        throw conflict('Tidak dapat menonaktifkan atau menurunkan peran admin aktif terakhir');
      }
    }

    let nextRoleId = existing.role_id;
    const roleChanged = nextRole !== existing.role;
    if (roleChanged) {
      const roleRow = await adminRepository.findRoleByName(client, nextRole);
      if (!roleRow) {
        throw validationError('Validasi data input gagal', [
          { field: 'role', issue: 'Peran tidak ditemukan' },
        ]);
      }
      nextRoleId = roleRow.id;
    }

    const updated = await adminRepository.updateUserAccount(client, {
      userId: targetUserId,
      roleId: nextRoleId,
      skpdId: nextSkpdId,
      isActive: nextIsActive,
    });

    // Cabut seluruh refresh token jika pengguna dinonaktifkan atau perannya berubah
    const deactivated = existing.is_active === true && nextIsActive === false;
    if (deactivated || roleChanged) {
      await adminRepository.revokeAllUserRefreshTokens(client, targetUserId);
    }

    await adminRepository.insertAuditLog(client, {
      userId: actorId,
      action: 'user.updated',
      entity: 'user',
      entityId: targetUserId,
      ip,
      details: {
        before: {
          role: existing.role,
          skpdId: existing.skpd_id || null,
          isActive: existing.is_active,
        },
        after: {
          role: updated.role,
          skpdId: updated.skpd_id || null,
          isActive: updated.is_active,
        },
      },
    });

    await client.query('COMMIT');
    return formatUser(updated);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  listUsers,
  listAuditLogs,
  createUser,
  updateUser,
};
