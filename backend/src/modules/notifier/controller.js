const { listNotificationsQuerySchema, notificationIdParamSchema } = require('./schema');
const notifierService = require('./service');

async function listNotifications(req, res, next) {
  try {
    const validatedQuery = listNotificationsQuerySchema.parse(req.query);
    const result = await notifierService.listNotifications(req.user.id, validatedQuery);
    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

async function markAsRead(req, res, next) {
  try {
    const { id } = notificationIdParamSchema.parse(req.params);
    const result = await notifierService.markAsRead({
      id,
      userId: req.user.id,
    });
    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listNotifications,
  markAsRead,
};
