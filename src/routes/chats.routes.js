const express = require('express');
const { v4: uuid } = require('uuid');
const { authMiddleware } = require('../auth');
const { db, getUserById, publicUser } = require('../store');
const { notifyUser } = require('../realtime');

const router = express.Router();

function chatsForUser(userId) {
  const result = [];
  for (const chat of db.chats.values()) {
    if (chat.memberIds.includes(userId)) {
      const msgs = db.messages.get(chat.id) || [];
      result.push({ ...chat, lastMessage: msgs[msgs.length - 1] || null, unread: 0 });
    }
  }
  return result;
}

// Список чатов текущего пользователя (включая личное "Избранное", которое создаётся при регистрации ниже)
router.get('/', authMiddleware, (req, res) => {
  res.json({ chats: chatsForUser(req.userId) });
});

// Создать личный чат с другим пользователем (если ещё не существует)
router.post('/direct', authMiddleware, (req, res) => {
  const { withUserId } = req.body || {};
  if (!withUserId) return res.status(400).json({ error: 'Не указан собеседник' });

  const existing = [...db.chats.values()].find(
    (c) => c.type === 'direct' && c.memberIds.includes(req.userId) && c.memberIds.includes(withUserId)
  );
  if (existing) return res.json({ chat: existing });

  const chat = {
    id: 'chat_' + uuid(),
    type: 'direct',
    name: null, // имя личного чата клиент определяет сам по собеседнику
    memberIds: [req.userId, withUserId],
    createdAt: new Date().toISOString(),
  };
  db.chats.set(chat.id, chat);
  db.messages.set(chat.id, []);

  res.status(201).json({ chat });
});

// Создать группу (до 125 участников, как в техническом задании клиента)
router.post('/group', authMiddleware, (req, res) => {
  const { name, memberIds } = req.body || {};
  if (!name) return res.status(400).json({ error: 'Укажите название группы' });

  const members = Array.from(new Set([req.userId, ...(memberIds || [])])).slice(0, 125);
  const chat = {
    id: 'grp_' + uuid(),
    type: 'group',
    name,
    memberIds: members,
    createdAt: new Date().toISOString(),
  };
  db.chats.set(chat.id, chat);
  db.messages.set(chat.id, []);

  members.forEach((id) => notifyUser(id, { type: 'chat_created', chat }));
  res.status(201).json({ chat });
});

// Создать канал (публичный/приватный, со ссылкой rm.sn.<slug>.me)
router.post('/channel', authMiddleware, (req, res) => {
  const { name, isPublic } = req.body || {};
  if (!name) return res.status(400).json({ error: 'Укажите название канала' });

  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 20) || 'channel';
  const chat = {
    id: 'ch_' + uuid(),
    type: 'channel',
    name,
    link: `rm.sn.${slug}.me`,
    isPublic: !!isPublic,
    memberIds: [req.userId],
    createdAt: new Date().toISOString(),
  };
  db.chats.set(chat.id, chat);
  db.messages.set(chat.id, []);

  res.status(201).json({ chat });
});

// История сообщений конкретного чата
router.get('/:chatId/messages', authMiddleware, (req, res) => {
  const chat = db.chats.get(req.params.chatId);
  if (!chat) return res.status(404).json({ error: 'Чат не найден' });
  if (!chat.memberIds.includes(req.userId)) return res.status(403).json({ error: 'Нет доступа к чату' });

  res.json({ messages: db.messages.get(chat.id) || [] });
});

// Отправить сообщение (текст или метаданные медиафайла)
router.post('/:chatId/messages', authMiddleware, (req, res) => {
  const chat = db.chats.get(req.params.chatId);
  if (!chat) return res.status(404).json({ error: 'Чат не найден' });
  if (!chat.memberIds.includes(req.userId)) return res.status(403).json({ error: 'Нет доступа к чату' });

  const { text, media } = req.body || {};
  if (!text && !media) return res.status(400).json({ error: 'Пустое сообщение' });

  const sender = getUserById(req.userId);
  const message = {
    id: uuid(),
    chatId: chat.id,
    fromUserId: req.userId,
    fromUsername: sender ? sender.username : null,
    text: text || null,
    media: media || null,
    time: new Date().toISOString(),
  };

  const list = db.messages.get(chat.id) || [];
  list.push(message);
  db.messages.set(chat.id, list);

  // Мгновенная доставка всем остальным участникам чата, кто сейчас на связи через WebSocket
  chat.memberIds
    .filter((id) => id !== req.userId)
    .forEach((id) => notifyUser(id, { type: 'new_message', chatId: chat.id, message }));

  res.status(201).json({ message });
});

module.exports = router;
