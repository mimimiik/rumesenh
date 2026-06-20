const express = require('express');
const { authMiddleware } = require('../auth');
const { getUserById, publicUser } = require('../store');

const router = express.Router();

router.get('/me', authMiddleware, (req, res) => {
  const user = getUserById(req.userId);
  if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
  res.json({ user: publicUser(user) });
});

router.patch('/me', authMiddleware, (req, res) => {
  const user = getUserById(req.userId);
  if (!user) return res.status(404).json({ error: 'Пользователь не найден' });

  const { name, bio } = req.body || {};
  if (typeof name === 'string') user.name = name.slice(0, 60);
  if (typeof bio === 'string') user.bio = bio.slice(0, 190); // тот же лимит, что в клиенте

  res.json({ user: publicUser(user) });
});

module.exports = router;
