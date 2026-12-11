const express = require('express');
const { authenticate } = require('../../common/middleware');
const notifierController = require('./controller');

const router = express.Router();

// Semua endpoint notifikasi wajib login (berlaku untuk semua peran)
router.use(authenticate);

router.get('/', notifierController.listNotifications);
router.patch('/:id/read', notifierController.markAsRead);

module.exports = router;
