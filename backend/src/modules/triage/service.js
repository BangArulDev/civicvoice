const pool = require('../../db/pool');
const { conflict, forbidden, notFound, validationError } = require('../../common/errors');
const notifierService = require('../notifier/service');
const triageRepository = require('./repository');
const { classifyCategoryName } = require('./categoryClassifier');

function toIsoString(value) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value;
}

function formatTriageItem(row) {
  // Derivasikan URL thumbnail dari berkas foto pertama yang tersimpan
  const thumbnailUrl = row.first_photo_url
    ? row.first_photo_url.replace(/\.jpg$/, '_thumb.jpg')
    : null;

  return {
    id: row.id,
    ticketNo: row.ticket_no,
    title: row.title,
    category: row.category_name,
    categoryId: row.category_id,
    priority: row.priority,
    status: row.status,
    location: {
      lat: parseFloat(row.lat),
      lng: parseFloat(row.lng),
    },
    thumbnailUrl,
    suggestedSkpdId: row.suggested_skpd_id || null,
    suggestedSkpdName: row.suggested_skpd_name || null,
    dueAt: toIsoString(row.due_at),
    remainingSeconds:
      row.remaining_seconds !== null && row.remaining_seconds !== undefined
        ? parseInt(row.remaining_seconds, 10)
        : null,
    createdAt: toIsoString(row.created_at),
  };
}

function formatComplaint(row) {
  return {
    id: row.id,
    ticketNo: row.ticket_no,
    title: row.title,
    description: row.description,
    categoryId: row.category_id,
    status: row.status,
    priority: row.priority,
    isAnonymous: row.is_anonymous,
    location: {
      lat: parseFloat(row.lat),
      lng: parseFloat(row.lng),
      accuracyM: row.gps_accuracy_m !== null ? parseFloat(row.gps_accuracy_m) : null,
      source: row.location_source,
    },
    photos: Array.isArray(row.photos) ? row.photos : [],
    skpdId: row.skpd_id || null,
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
  };
}

function formatSkpdTask(row) {
  return {
    ...formatComplaint(row),
    category: row.category_name,
    disposedAt: toIsoString(row.disposed_at),
    dueAt: toIsoString(row.due_at),
    remainingSeconds:
      row.remaining_seconds !== null && row.remaining_seconds !== undefined
        ? parseInt(row.remaining_seconds, 10)
        : null,
  };
}

/**
 * Mengelompokkan aduan baru berdasarkan kategori pilihan warga dan kata kunci (FR-M2-01).
 * Mengembalikan kategori pilihan warga bila tidak ada kategori lain yang lebih jelas.
 */
async function classifyComplaintCategory({ selectedCategory, title, description }) {
  const name = classifyCategoryName({
    selectedName: selectedCategory.name,
    title,
    description,
  });
  if (name === selectedCategory.name) return selectedCategory;

  // Kategori hasil klasifikasi bisa saja sudah dinonaktifkan di database
  const category = await triageRepository.findActiveCategoryByName(name);
  return category || selectedCategory;
}

async function getTriageQueue({ page = 1, limit = 20 }) {
  const result = await triageRepository.getTriageQueue({ page, limit });

  return {
    data: result.rows.map(formatTriageItem),
    page,
    limit,
    total: result.total,
  };
}

/**
 * Memverifikasi atau menolak aduan pada tahap triase dalam satu transaksi atomik
 * bersama pencatatan status_history dan audit_logs.
 */
async function verifyComplaint({ complaintId, data, currentUser, ip }) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const complaint = await triageRepository.findComplaintByIdForUpdate(complaintId, client);
    if (!complaint) {
      throw notFound('Aduan tidak ditemukan');
    }

    let nextStatus;
    let nextCategoryId = complaint.category_id;
    let nextPriority = complaint.priority;
    let historyNote;
    let auditAction;

    if (data.action === 'verify') {
      if (complaint.status !== 'baru') {
        throw conflict(
          `Aduan dengan status '${complaint.status}' tidak dapat diverifikasi`
        );
      }

      if (data.categoryId !== undefined) {
        const category = await triageRepository.findActiveCategoryById(data.categoryId, client);
        if (!category) {
          throw validationError('Kategori aduan tidak ditemukan', [
            { field: 'categoryId', issue: 'category_not_found' },
          ]);
        }
        nextCategoryId = data.categoryId;
      }

      if (data.priority !== undefined) {
        nextPriority = data.priority;
      }

      nextStatus = 'diverifikasi';
      historyNote = data.reason || 'Aduan diverifikasi oleh operator';
      auditAction = 'complaint.verify';
    } else {
      // Penolakan hanya diizinkan dari status 'baru' atau 'diverifikasi'
      if (!['baru', 'diverifikasi'].includes(complaint.status)) {
        throw conflict(
          `Aduan dengan status '${complaint.status}' tidak dapat ditolak`
        );
      }

      nextStatus = 'ditolak';
      historyNote = data.reason;
      auditAction = 'complaint.reject';
    }

    await triageRepository.updateComplaintVerification(
      {
        id: complaintId,
        status: nextStatus,
        categoryId: nextCategoryId,
        priority: nextPriority,
      },
      client
    );

    await triageRepository.insertStatusHistory(
      {
        complaintId,
        status: nextStatus,
        changedBy: currentUser.id,
        note: historyNote,
      },
      client
    );

    await triageRepository.insertAuditLog(
      {
        userId: currentUser.id,
        action: auditAction,
        entity: 'complaints',
        entityId: complaintId,
        ip,
      },
      client
    );

    // Kirim notifikasi ke pelapor terdaftar dalam transaksi yang sama (anonim tanpa akun dilewati)
    if (complaint.reporter_id) {
      const notifTitle =
        nextStatus === 'diverifikasi'
          ? `Aduan ${complaint.ticket_no} Diverifikasi`
          : `Aduan ${complaint.ticket_no} Ditolak`;
      const notifBody =
        nextStatus === 'diverifikasi'
          ? `Aduan Anda dengan nomor tiket ${complaint.ticket_no} telah diverifikasi oleh operator.`
          : `Aduan Anda (${complaint.ticket_no}) ditolak dengan alasan: ${historyNote}`;

      await notifierService.createNotification(
        {
          userId: complaint.reporter_id,
          type: 'status_changed',
          title: notifTitle,
          body: notifBody,
          complaintId,
        },
        client
      );
    }

    const updatedRow = await triageRepository.findComplaintDetailById(complaintId, client);

    await client.query('COMMIT');
    return formatComplaint(updatedRow);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Mendisposisikan aduan terverifikasi ke SKPD tujuan dan memulai timer SLA 72 jam
 * dalam satu transaksi atomik.
 */
async function disposeComplaint({ complaintId, data, currentUser, ip }) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const complaint = await triageRepository.findComplaintByIdForUpdate(complaintId, client);
    if (!complaint) {
      throw notFound('Aduan tidak ditemukan');
    }

    if (complaint.status !== 'diverifikasi') {
      throw conflict('Aduan belum diverifikasi atau sudah didisposisi');
    }

    const skpd = await triageRepository.findActiveSkpdById(data.skpdId, client);
    if (!skpd) {
      throw notFound('SKPD tujuan tidak ditemukan');
    }

    const disposition = await triageRepository.insertDisposition(
      {
        complaintId,
        skpdId: skpd.id,
        operatorId: currentUser.id,
        note: data.note,
      },
      client
    );

    // Hitung due_at = disposed_at + 72 jam langsung di database dalam transaksi yang sama
    const sla = await triageRepository.insertSlaTrackingFromDisposition(disposition.id, client);

    await triageRepository.updateComplaintDisposition(
      {
        id: complaintId,
        status: 'didisposisi',
        skpdId: skpd.id,
      },
      client
    );

    await triageRepository.insertStatusHistory(
      {
        complaintId,
        status: 'didisposisi',
        changedBy: currentUser.id,
        note: data.note || `Aduan didisposisikan ke ${skpd.name}`,
      },
      client
    );

    await triageRepository.insertAuditLog(
      {
        userId: currentUser.id,
        action: 'complaint.disposition',
        entity: 'complaints',
        entityId: complaintId,
        ip,
      },
      client
    );

    // Notifikasi status_changed ke pelapor terdaftar (jika ada)
    if (complaint.reporter_id) {
      await notifierService.createNotification(
        {
          userId: complaint.reporter_id,
          type: 'status_changed',
          title: `Aduan ${complaint.ticket_no} Didisposisikan`,
          body: `Aduan ${complaint.ticket_no} telah diteruskan ke ${skpd.name} untuk ditindaklanjuti.`,
          complaintId,
        },
        client
      );
    }

    // Notifikasi assigned ke seluruh petugas SKPD tujuan
    await notifierService.notifySkpd(
      skpd.id,
      {
        type: 'assigned',
        title: `Tugas Baru ${complaint.ticket_no}`,
        body: `Aduan ${complaint.ticket_no} (${complaint.title}) telah didisposisikan ke ${skpd.name}.`,
        complaintId,
      },
      client
    );

    await client.query('COMMIT');

    return {
      id: parseInt(disposition.id, 10),
      complaintId: disposition.complaint_id,
      skpdId: disposition.skpd_id,
      operatorId: disposition.operator_id,
      disposedAt: toIsoString(disposition.disposed_at),
      dueAt: toIsoString(sla.due_at),
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Mengembalikan aduan salah alamat dari SKPD pemegang saat ini ke antrean operator ('diverifikasi'),
 * mengisi returned_at & return_reason, dan menghapus catatan SLA aktif dalam satu transaksi.
 */
async function returnComplaint({ complaintId, data, currentUser, ip }) {
  if (!currentUser.skpdId) {
    throw forbidden('Akun petugas tidak terhubung dengan SKPD manapun');
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const complaint = await triageRepository.findComplaintByIdForUpdate(complaintId, client);
    if (!complaint) {
      throw notFound('Aduan tidak ditemukan');
    }

    const activeDisposition = await triageRepository.findActiveDispositionByComplaintId(
      complaintId,
      client,
      { forUpdate: true }
    );

    // Pastikan SKPD pengguna adalah pemegang disposisi aktif aduan ini
    if (!activeDisposition || activeDisposition.skpd_id !== currentUser.skpdId) {
      throw forbidden('Anda tidak memiliki izin untuk mengembalikan aduan yang bukan tugas SKPD Anda');
    }

    // Pengembalian hanya sah dari status 'didisposisi' atau 'diterima'
    if (!['didisposisi', 'diterima'].includes(complaint.status)) {
      throw conflict(
        `Aduan dengan status '${complaint.status}' tidak dapat dikembalikan ke operator`
      );
    }

    await triageRepository.markDispositionReturned(
      {
        dispositionId: activeDisposition.id,
        reason: data.reason,
      },
      client
    );

    await triageRepository.deleteSlaTrackingByComplaintId(complaintId, client);

    await triageRepository.updateComplaintDisposition(
      {
        id: complaintId,
        status: 'diverifikasi',
        skpdId: null,
      },
      client
    );

    await triageRepository.insertStatusHistory(
      {
        complaintId,
        status: 'diverifikasi',
        changedBy: currentUser.id,
        note: data.reason,
      },
      client
    );

    await triageRepository.insertAuditLog(
      {
        userId: currentUser.id,
        action: 'complaint.return',
        entity: 'complaints',
        entityId: complaintId,
        ip,
      },
      client
    );

    // Notifikasi status_changed ke pelapor terdaftar (jika ada)
    if (complaint.reporter_id) {
      await notifierService.createNotification(
        {
          userId: complaint.reporter_id,
          type: 'status_changed',
          title: `Aduan ${complaint.ticket_no} Dikembalikan ke Operator`,
          body: `Aduan ${complaint.ticket_no} sedang ditinjau ulang oleh operator untuk penentuan dinas yang tepat.`,
          complaintId,
        },
        client
      );
    }

    // Notifikasi returned ke seluruh operator aktif
    await notifierService.notifyRole(
      'operator',
      {
        type: 'returned',
        title: `Aduan ${complaint.ticket_no} Dikembalikan SKPD`,
        body: `Aduan ${complaint.ticket_no} dikembalikan ke antrean operator dengan alasan: ${data.reason}`,
        complaintId,
      },
      client
    );

    const updatedRow = await triageRepository.findComplaintDetailById(complaintId, client);

    await client.query('COMMIT');
    return formatComplaint(updatedRow);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Mengambil daftar tugas aktif milik SKPD pengguna yang sedang login.
 */
async function listSkpdTasks({ currentUser, query }) {
  if (!currentUser.skpdId) {
    throw forbidden('Akun petugas tidak terhubung dengan SKPD manapun');
  }

  const result = await triageRepository.listSkpdTasks({
    skpdId: currentUser.skpdId,
    page: query.page,
    limit: query.limit,
    status: query.status || null,
  });

  return {
    data: result.rows.map(formatSkpdTask),
    page: query.page,
    limit: query.limit,
    total: result.total,
  };
}

/**
 * Mengambil daftar SKPD aktif yang diurutkan menurut nama untuk tujuan disposisi.
 */
async function listSkpd() {
  const rows = await triageRepository.findAllActiveSkpd();
  return {
    data: rows.map((row) => ({
      id: row.id,
      name: row.name,
    })),
  };
}

/**
 * Mengambil info disposisi aktif sebuah aduan (digunakan oleh modul lain seperti complaint).
 */
async function getActiveDispositionByComplaintId(complaintId) {
  const row = await triageRepository.findActiveDispositionByComplaintId(complaintId);
  if (!row) return null;

  return {
    id: parseInt(row.id, 10),
    complaintId: row.complaint_id,
    skpdId: row.skpd_id,
    skpdName: row.skpd_name,
    operatorId: row.operator_id,
    note: row.note || null,
    disposedAt: toIsoString(row.disposed_at),
    dueAt: toIsoString(row.due_at),
  };
}

module.exports = {
  classifyComplaintCategory,
  getTriageQueue,
  verifyComplaint,
  disposeComplaint,
  returnComplaint,
  listSkpd,
  listSkpdTasks,
  getActiveDispositionByComplaintId,
};
