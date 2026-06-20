const express = require('express');
const { v4: uuid } = require('uuid');
const { authMiddleware } = require('../auth');
const { db, getUserByUsername, getUserById, publicUser } = require('../store');
const { notifyUser } = require('../realtime');

const router = express.Router();

// Список друзей текущего пользователя
router.get('/', authMiddleware, (req, res) => {
  const friendIds = db.friends.get(req.userId) || new Set();
  const friends = [...friendIds].map((id) => publicUser(getUserById(id))).filter(Boolean);
  res.json({ friends });
});

// Список входящих заявок в друзья
router.get('/requests', authMiddleware, (req, res) => {
  const requests = db.friendRequests.get(req.userId) || [];
  res.json({ requests });
});

// Отправить заявку в друзья по юзернейму
router.post('/requests', authMiddleware, (req, res) => {
  const { username } = req.body || {};
  if (!username) return res.status(400).json({ error: 'Укажите юзернейм' });

  const target = getUserByUsername(username);
  if (!target) return res.status(404).json({ error: 'Пользователь не найден' });
  if (target.id === req.userId) return res.status(400).json({ error: 'Нельзя добавить самого себя' });

  const already = (db.friends.get(req.userId) || new Set()).has(target.id);
  if (already) return res.status(409).json({ error: 'Уже в друзьях' });

  const fromUser = getUserById(req.userId);
  const requestsForTarget = db.friendRequests.get(target.id) || [];
  const exists = requestsForTarget.some((r) => r.fromUserId === req.userId);
  if (exists) return res.status(409).json({ error: 'Заявка уже отправлена' });

  const request = {
    id: uuid(),
    fromUserId: req.userId,
    fromUsername: fromUser.username,
    fromName: fromUser.name,
    createdAt: new Date().toISOString(),
  };
  requestsForTarget.push(request);
  db.friendRequests.set(target.id, requestsForTarget);

  // Если получатель сейчас онлайн через WebSocket — мгновенно уведомляем его
  notifyUser(target.id, { type: 'friend_request', request });

  res.status(201).json({ ok: true });
});

// Принять заявку
router.post('/requests/:id/accept', authMiddleware, (req, res) => {
  const requests = db.friendRequests.get(req.userId) || [];
  const request = requests.find((r) => r.id === req.params.id);
  if (!request) return res.status(404).json({ error: 'Заявка не найдена' });

  db.friendRequests.set(req.userId, requests.filter((r) => r.id !== request.id));

  if (!db.friends.has(req.userId)) db.friends.set(req.userId, new Set());
  if (!db.friends.has(request.fromUserId)) db.friends.set(request.fromUserId, new Set());
  db.friends.get(req.userId).add(request.fromUserId);
  db.friends.get(request.fromUserId).add(req.userId);

  const me = getUserById(req.userId);
  notifyUser(request.fromUserId, { type: 'friend_accepted', friend: publicUser(me) });

  res.json({ ok: true });
});

// Отклонить заявку
router.post('/requests/:id/decline', authMiddleware, (req, res) => {
  const requests = db.friendRequests.get(req.userId) || [];
  db.friendRequests.set(req.userId, requests.filter((r) => r.id !== req.params.id));
  res.json({ ok: true });
});

module.exports = router;
