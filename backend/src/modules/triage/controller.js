const {
  complaintIdParamSchema,
  getTriageQueueQuerySchema,
  verifyComplaintSchema,
  dispositionSchema,
  returnComplaintSchema,
  listSkpdTasksQuerySchema,
} = require('./schema');
const triageService = require('./service');

function extractClientIp(req) {
  return req.ip || req.connection?.remoteAddress || null;
}

async function getTriageQueue(req, res, next) {
  try {
    const validatedQuery = getTriageQueueQuerySchema.parse(req.query);
    const result = await triageService.getTriageQueue(validatedQuery);
    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

async function verifyComplaint(req, res, next) {
  try {
    const { id } = complaintIdParamSchema.parse(req.params);
    const validatedData = verifyComplaintSchema.parse(req.body);

    const result = await triageService.verifyComplaint({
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

async function disposeComplaint(req, res, next) {
  try {
    const { id } = complaintIdParamSchema.parse(req.params);
    const validatedData = dispositionSchema.parse(req.body);

    const result = await triageService.disposeComplaint({
      complaintId: id,
      data: validatedData,
      currentUser: req.user,
      ip: extractClientIp(req),
    });

    return res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

async function returnComplaint(req, res, next) {
  try {
    const { id } = complaintIdParamSchema.parse(req.params);
    const validatedData = returnComplaintSchema.parse(req.body);

    const result = await triageService.returnComplaint({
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

async function listSkpd(req, res, next) {
  try {
    const result = await triageService.listSkpd();
    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

async function listSkpdTasks(req, res, next) {
  try {
    const validatedQuery = listSkpdTasksQuerySchema.parse(req.query);
    const result = await triageService.listSkpdTasks({
      currentUser: req.user,
      query: validatedQuery,
    });

    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getTriageQueue,
  verifyComplaint,
  disposeComplaint,
  returnComplaint,
  listSkpd,
  listSkpdTasks,
};
