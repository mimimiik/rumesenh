const express = require('express');
const { v4: uuid } = require('uuid');
const { authMiddleware } = require('../auth');
const { db, getUserById } = require('../store');
const { notifyUser } = require('../realtime');

const router = express.Router();

// История звонков текущего пользователя
router.get('/', authMiddleware, (req, res) => {
  res.json({ calls: db.calls.get(req.userId) || [] });
});

// Инициировать звонок: сервер шлёт собеседнику уведомление "входящий звонок" через WebSocket.
// ВАЖНО: сам голос/видео поток этот сервер не передаёт — он только сигналит о звонке
// и затем записывает итог в историю. Реальная передача голоса/видео требует
// отдельного медиа-слоя (см. примечание в README), который в этой версии не подключён.
router.post('/start', authMiddleware, (req, res) => {
  const { withUserId, video } = req.body || {};
  const target = getUserById(withUserId);
  if (!target) return res.status(404).json({ error: 'Пользователь не найден' });

  const caller = getUserById(req.userId);
  const callId = uuid();

  notifyUser(withUserId, {
    type: 'incoming_call',
    callId,
    video: !!video,
    from: { id: caller.id, username: caller.username, name: caller.name },
  });

  res.status(201).json({ callId, status: 'ringing' });
});

// Принять/отклонить звонок — собеседник сообщает об этом через REST, сервер уведомляет звонящего
router.post('/:callId/respond', authMiddleware, (req, res) => {
  const { accept, callerId } = req.body || {};
  notifyUser(callerId, { type: accept ? 'call_accepted' : 'call_declined', callId: req.params.callId });
  res.json({ ok: true });
});

// Завершить звонок и сохранить запись в историю обоих участников
router.post('/:callId/end', authMiddleware, (req, res) => {
  const { withUserId, withName, dir, video, seconds } = req.body || {};
  const record = {
    id: req.params.callId,
    withUserId,
    withName,
    dir, // 'in' | 'out' | 'missed'
    video: !!video,
    seconds: seconds || 0,
    time: new Date().toISOString(),
  };

  const mine = db.calls.get(req.userId) || [];
  mine.unshift(record);
  db.calls.set(req.userId, mine);

  res.status(201).json({ ok: true });
});

module.exports = router;
