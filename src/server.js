const express = require('express');
const cors = require('cors');
const http = require('http');

const { attachWebSocketServer, isOnline } = require('./realtime');
const authRoutes = require('./routes/auth.routes');
const profileRoutes = require('./routes/profile.routes');
const friendsRoutes = require('./routes/friends.routes');
const chatsRoutes = require('./routes/chats.routes');
const callsRoutes = require('./routes/calls.routes');
const { authMiddleware } = require('./auth');

const app = express();
app.use(cors()); // на тестовом этапе разрешаем запросы с любого источника
app.use(express.json({ limit: '5mb' })); // лимит увеличен под медиа-метаданные/превью

// Render передаёт порт через переменную окружения PORT — слушать нужно именно его,
// а не захардкоженный номер, иначе сервис не запустится на платформе.
const PORT = process.env.PORT || 3000;

// Простой эндпоинт для проверки, что сервер жив (полезно и для самого Render health check)
app.get('/', (req, res) => {
  res.json({ ok: true, service: 'rumesen-server', time: new Date().toISOString() });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/friends', friendsRoutes);
app.use('/api/chats', chatsRoutes);
app.use('/api/calls', callsRoutes);

// Узнать, онлайн ли конкретный пользователь прямо сейчас (используется клиентом
// для отображения статуса "в сети" / "был недавно" у собеседника)
app.get('/api/presence/:userId', authMiddleware, (req, res) => {
  res.json({ online: isOnline(req.params.userId) });
});

const server = http.createServer(app);
attachWebSocketServer(server);

server.listen(PORT, () => {
  console.log(`Rumesen server запущен на порту ${PORT}`);
});
