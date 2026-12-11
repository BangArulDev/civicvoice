const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sharp = require('sharp');
const pool = require('../../db/pool');
const config = require('../../common/config');
const { conflict, forbidden, notFound, validationError } = require('../../common/errors');
const notifierService = require('../notifier/service');
const slaRepository = require('./repository');

const ALLOWED_STATUS_TRANSITIONS = {
  didisposisi: 'diterima',
  diterima: 'diproses',
  diproses: 'selesai',
};

const DEFAULT_STATUS_NOTES = {
  diterima: 'Aduan telah diterima oleh petugas SKPD',
  diproses: 'Aduan sedang dalam proses penanganan di lapangan',
  selesai: 'Penanganan aduan telah selesai dilaksanakan',
};

function toIsoString(value) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value;
}

function isValidImageMagicBytes(buffer) {
  if (!buffer || buffer.length < 8) return false;
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;
  return isJpeg || isPng;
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

function formatEvidence(row) {
  return {
    id: parseInt(row.id, 10),
    complaintId: row.complaint_id,
    photoUrl: row.photo_url,
    thumbUrl: row.thumb_url,
    note: row.note || null,
    createdAt: toIsoString(row.created_at),
  };
}

/**
 * Mengubah status progres penanganan oleh petugas SKPD pemegang disposisi aktif.
 * Menggunakan SELECT ... FOR UPDATE dan satu transaksi bersama status_history, audit_logs,
 * sla_tracking (bila selesai), serta notifikasi ke pelapor terdaftar.
 */
async function updateComplaintStatus({ complaintId, data, currentUser, ip }) {
  if (!currentUser.skpdId) {
    throw forbidden('Akun petugas tidak terhubung dengan SKPD manapun');
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const complaint = await slaRepository.findComplaintByIdForUpdate(complaintId, client);
    if (!complaint) {
      throw notFound('Aduan tidak ditemukan');
    }

    const activeDisposition = await slaRepository.findActiveDisposition(complaintId, client, {
      forUpdate: true,
    });

    if (!activeDisposition || activeDisposition.skpd_id !== currentUser.skpdId) {
      throw forbidden('Anda tidak memiliki izin mengubah status aduan yang bukan tugas SKPD Anda');
    }

    const allowedNext = ALLOWED_STATUS_TRANSITIONS[complaint.status];
    if (allowedNext !== data.status) {
      throw conflict(
        `Transisi status dari '${complaint.status}' ke '${data.status}' tidak diizinkan`
      );
    }

    // Status 'selesai' wajib memiliki minimal 1 foto bukti penyelesaian
    if (data.status === 'selesai') {
      const evidenceCount = await slaRepository.countEvidenceByComplaintId(complaintId, client);
      if (evidenceCount < 1) {
        throw validationError(
          'Foto bukti penyelesaian wajib diunggah sebelum status diubah menjadi selesai',
          [{ field: 'status', issue: 'evidence_required' }]
        );
      }

      await slaRepository.markSlaCompleted(complaintId, client);
    }

    await slaRepository.updateComplaintStatus(
      { id: complaintId, status: data.status },
      client
    );

    const historyNote = data.note || DEFAULT_STATUS_NOTES[data.status];
    await slaRepository.insertStatusHistory(
      {
        complaintId,
        status: data.status,
        changedBy: currentUser.id,
        note: historyNote,
      },
      client
    );

    await slaRepository.insertAuditLog(
      {
        userId: currentUser.id,
        action: `complaint.status.${data.status}`,
        entity: 'complaints',
        entityId: complaintId,
        ip,
      },
      client
    );

    if (complaint.reporter_id) {
      await notifierService.createNotification(
        {
          userId: complaint.reporter_id,
          type: 'status_changed',
          title: `Status Aduan ${complaint.ticket_no}: ${data.status}`,
          body: `Aduan ${complaint.ticket_no} (${complaint.title}) kini berstatus '${data.status}'. ${historyNote}`,
          complaintId,
        },
        client
      );
    }

    const updatedRow = await slaRepository.findComplaintDetailById(complaintId, client);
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
 * Mengunggah foto bukti penyelesaian aduan oleh petugas SKPD pemegang disposisi aktif.
 * Maksimal 5 foto per aduan, diproses ulang sebagai JPEG + thumbnail 320px.
 */
async function uploadEvidence({ complaintId, file, note, currentUser, ip }) {
  if (!currentUser.skpdId) {
    throw forbidden('Akun petugas tidak terhubung dengan SKPD manapun');
  }

  if (!file || !file.buffer) {
    throw validationError('Foto bukti penyelesaian wajib disertakan', [
      { field: 'photo', issue: 'photo_required' },
    ]);
  }

  if (!isValidImageMagicBytes(file.buffer)) {
    throw validationError(
      'Format berkas foto tidak valid. Hanya gambar JPEG dan PNG yang diperbolehkan',
      [{ field: 'photo', issue: 'invalid_image_type' }]
    );
  }

  const client = await pool.connect();
  const writtenFiles = [];

  try {
    await client.query('BEGIN');

    const complaint = await slaRepository.findComplaintByIdForUpdate(complaintId, client);
    if (!complaint) {
      throw notFound('Aduan tidak ditemukan');
    }

    const activeDisposition = await slaRepository.findActiveDisposition(complaintId, client, {
      forUpdate: true,
    });
    if (!activeDisposition || activeDisposition.skpd_id !== currentUser.skpdId) {
      throw forbidden('Anda tidak memiliki izin mengunggah bukti untuk aduan bukan tugas SKPD Anda');
    }

    if (!['diterima', 'diproses'].includes(complaint.status)) {
      throw conflict(
        `Foto bukti hanya dapat diunggah saat status aduan 'diterima' atau 'diproses'`
      );
    }

    const existingCount = await slaRepository.countEvidenceByComplaintId(complaintId, client);
    if (existingCount >= 5) {
      throw validationError('Maksimal 5 foto bukti penyelesaian per aduan', [
        { field: 'photo', issue: 'too_many_photos' },
      ]);
    }

    const evidenceDir = path.join(config.uploadDir, 'evidence', complaintId);
    fs.mkdirSync(evidenceDir, { recursive: true });

    const photoUuid = crypto.randomUUID();
    const mainFileName = `${photoUuid}.jpg`;
    const thumbFileName = `${photoUuid}_thumb.jpg`;
    const mainFilePath = path.join(evidenceDir, mainFileName);
    const thumbFilePath = path.join(evidenceDir, thumbFileName);

    await sharp(file.buffer)
      .rotate()
      .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toFile(mainFilePath);
    writtenFiles.push(mainFilePath);

    await sharp(file.buffer)
      .rotate()
      .resize(320, 320, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 80 })
      .toFile(thumbFilePath);
    writtenFiles.push(thumbFilePath);

    const photoUrl = `/uploads/evidence/${complaintId}/${mainFileName}`;
    const thumbUrl = `/uploads/evidence/${complaintId}/${thumbFileName}`;

    const saved = await slaRepository.insertEvidence(
      {
        complaintId,
        uploadedBy: currentUser.id,
        photoUrl,
        thumbUrl,
        note,
      },
      client
    );

    await slaRepository.insertAuditLog(
      {
        userId: currentUser.id,
        action: 'complaint.evidence.upload',
        entity: 'resolution_evidence',
        entityId: String(saved.id),
        ip,
      },
      client
    );

    await client.query('COMMIT');
    return formatEvidence(saved);
  } catch (error) {
    await client.query('ROLLBACK');
    for (const filePath of writtenFiles) {
      try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      } catch (cleanupErr) {
        console.error('[EVIDENCE CLEANUP ERROR]', cleanupErr);
      }
    }
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Mengambil status dan sisa waktu SLA satu aduan untuk operator, admin, atau SKPD pemegang.
 */
async function getComplaintSla({ complaintId, currentUser }) {
  const detail = await slaRepository.findComplaintDetailById(complaintId);
  if (!detail) {
    throw notFound('Aduan tidak ditemukan');
  }

  if (currentUser.role === 'skpd') {
    const activeDisposition = await slaRepository.findActiveDisposition(complaintId);
    if (!currentUser.skpdId || !activeDisposition || activeDisposition.skpd_id !== currentUser.skpdId) {
      throw forbidden('Anda tidak memiliki izin melihat SLA aduan yang bukan tugas SKPD Anda');
    }
  }

  const sla = await slaRepository.findSlaByComplaintId(complaintId);
  if (!sla) {
    throw notFound('Data SLA tidak ditemukan karena aduan belum didisposisikan');
  }

  const dueMs = new Date(sla.due_at).getTime();
  const remainingSeconds = Math.floor((dueMs - Date.now()) / 1000);
  const warningThresholdSeconds = config.sla.warningHours * 3600;

  let state = 'on_track';
  if (sla.completed_at) {
    state = 'completed';
  } else if (sla.breached_at || remainingSeconds < 0) {
    state = 'breached';
  } else if (sla.warned_at || remainingSeconds <= warningThresholdSeconds) {
    state = 'warning';
  }

  return {
    complaintId: sla.complaint_id,
    dueAt: toIsoString(sla.due_at),
    remainingSeconds,
    state,
    warnedAt: toIsoString(sla.warned_at),
    breachedAt: toIsoString(sla.breached_at),
    completedAt: toIsoString(sla.completed_at),
  };
}

/**
 * Mengambil daftar bukti penyelesaian aduan (digunakan oleh complaint/service.js).
 */
async function getEvidenceByComplaintId(complaintId) {
  const rows = await slaRepository.findEvidenceByComplaintId(complaintId);
  return rows.map(formatEvidence);
}

/**
 * Memeriksa seluruh pelacakan SLA aktif secara idempoten (dapat dipanggil oleh cron maupun test).
 * - Mengklaim peringatan (warning) via UPDATE bersyarat dan mengirim notif sla_warning ke SKPD pemegang.
 * - Mengklaim pelanggaran (breach) via UPDATE bersyarat, mengirim sla_breached ke SKPD + operator + admin,
 *   dan mencatat audit_logs (action: 'sla.breached').
 */
async function runSlaCheck(now = new Date()) {
  const checkDate = now instanceof Date ? now : new Date(now);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Peringatan SLA mendekati batas waktu (sisa <= SLA_WARNING_HOURS)
    const warnedRows = await slaRepository.claimSlaWarnings(
      checkDate,
      config.sla.warningHours,
      client
    );

    for (const row of warnedRows) {
      let targetSkpdId = row.skpd_id;
      if (!targetSkpdId) {
        const disp = await slaRepository.findActiveDisposition(row.complaint_id, client);
        targetSkpdId = disp ? disp.skpd_id : null;
      }

      await notifierService.notifySkpd(
        targetSkpdId,
        {
          type: 'sla_warning',
          title: `Peringatan SLA ${row.ticket_no}`,
          body: `Aduan ${row.ticket_no} (${row.title}) mendekati batas waktu SLA (${config.sla.warningHours} jam tersisa atau kurang).`,
          complaintId: row.complaint_id,
        },
        client
      );
    }

    // 2. Pelanggaran SLA dan eskalasi ke SKPD, seluruh operator, dan seluruh admin
    const breachedRows = await slaRepository.claimSlaBreaches(checkDate, client);

    for (const row of breachedRows) {
      let targetSkpdId = row.skpd_id;
      if (!targetSkpdId) {
        const disp = await slaRepository.findActiveDisposition(row.complaint_id, client);
        targetSkpdId = disp ? disp.skpd_id : null;
      }

      const targetUserIds = await notifierService.getEscalationTargetUserIds(targetSkpdId, client);
      await notifierService.notifyUsersUnique(
        targetUserIds,
        {
          type: 'sla_breached',
          title: `SLA Terlewati ${row.ticket_no}`,
          body: `Penanganan aduan ${row.ticket_no} (${row.title}) telah melewati batas waktu SLA 72 jam dan dieskalasi.`,
          complaintId: row.complaint_id,
        },
        client
      );

      await slaRepository.insertAuditLog(
        {
          userId: null,
          action: 'sla.breached',
          entity: 'complaints',
          entityId: row.complaint_id,
          ip: null,
        },
        client
      );
    }

    await client.query('COMMIT');

    return {
      warned: warnedRows.length,
      breached: breachedRows.length,
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  updateComplaintStatus,
  uploadEvidence,
  getComplaintSla,
  getEvidenceByComplaintId,
  runSlaCheck,
};
