const express = require('express');
const bcrypt = require('bcryptjs');
const { createUser, getUserByUsername, publicUser } = require('../store');
const { signToken } = require('../auth');

const router = express.Router();

// Те же правила, что в клиенте: логин от 5 латинских букв/цифр, пароль 8-16 символов.
const USERNAME_RE = /^[A-Za-z0-9]{5,}$/;

router.post('/register', async (req, res) => {
  const { username, password, name } = req.body || {};

  if (!username || !USERNAME_RE.test(username)) {
    return res.status(400).json({ error: 'Логин должен быть от 5 латинских букв/цифр, без спецсимволов' });
  }
  if (!password || password.length < 8 || password.length > 16) {
    return res.status(400).json({ error: 'Пароль должен быть от 8 до 16 символов' });
  }
  if (getUserByUsername(username)) {
    return res.status(409).json({ error: 'Этот логин уже занят' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = createUser({ username, passwordHash, name });
  const token = signToken(user.id);

  res.status(201).json({ token, user: publicUser(user) });
});

router.post('/login', async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Укажите логин и пароль' });
  }

  const user = getUserByUsername(username);
  if (!user) {
    return res.status(401).json({ error: 'Пользователь не найден' });
  }

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    return res.status(401).json({ error: 'Неверный пароль' });
  }

  const token = signToken(user.id);
  res.json({ token, user: publicUser(user) });
});

module.exports = router;
