const {
  userIdParamSchema,
  listUsersQuerySchema,
  createUserSchema,
  updateUserSchema,
  listAuditLogsQuerySchema,
} = require('./schema');
const adminService = require('./service');

function extractClientIp(req) {
  return req.ip || req.connection?.remoteAddress || null;
}

async function listUsers(req, res, next) {
  try {
    const query = listUsersQuerySchema.parse(req.query);
    const result = await adminService.listUsers(query);
    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

async function createUser(req, res, next) {
  try {
    const payload = createUserSchema.parse(req.body);
    const user = await adminService.createUser({
      ...payload,
      actorId: req.user.id,
      ip: extractClientIp(req),
    });
    return res.status(201).json(user);
  } catch (error) {
    next(error);
  }
}

async function updateUser(req, res, next) {
  try {
    const { id } = userIdParamSchema.parse(req.params);
    const payload = updateUserSchema.parse(req.body);
    const user = await adminService.updateUser({
      targetUserId: id,
      actorId: req.user.id,
      ...payload,
      ip: extractClientIp(req),
    });
    return res.status(200).json(user);
  } catch (error) {
    next(error);
  }
}

async function listAuditLogs(req, res, next) {
  try {
    const query = listAuditLogsQuerySchema.parse(req.query);
    const result = await adminService.listAuditLogs(query);
    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listUsers,
  createUser,
  updateUser,
  listAuditLogs,
};
