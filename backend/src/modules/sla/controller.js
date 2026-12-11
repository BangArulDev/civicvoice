const {
  complaintIdParamSchema,
  updateStatusSchema,
  uploadEvidenceSchema,
} = require('./schema');
const slaService = require('./service');

function extractClientIp(req) {
  return req.ip || req.connection?.remoteAddress || null;
}

async function updateComplaintStatus(req, res, next) {
  try {
    const { id } = complaintIdParamSchema.parse(req.params);
    const validatedData = updateStatusSchema.parse(req.body);

    const result = await slaService.updateComplaintStatus({
      complaintId: id,
      data: validatedData,
      currentUser: req.user,
      ip: extractClientIp(req),
    });

    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

async function uploadEvidence(req, res, next) {
  try {
    const { id } = complaintIdParamSchema.parse(req.params);
    const validatedData = uploadEvidenceSchema.parse(req.body || {});

    const result = await slaService.uploadEvidence({
      complaintId: id,
      file: req.file,
      note: validatedData.note,
      currentUser: req.user,
      ip: extractClientIp(req),
    });

    return res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

async function getComplaintSla(req, res, next) {
  try {
    const { id } = complaintIdParamSchema.parse(req.params);
    const result = await slaService.getComplaintSla({
      complaintId: id,
      currentUser: req.user,
    });

    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  updateComplaintStatus,
  uploadEvidence,
  getComplaintSla,
};
