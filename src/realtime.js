const { WebSocketServer } = require('ws');
const { verifyToken } = require('./auth');

// userId -> ws-соединение (если пользователь онлайн прямо сейчас)
const onlineUsers = new Map();

function notifyUser(userId, payload) {
  const ws = onlineUsers.get(userId);
  if (ws && ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
    return true;
  }
  return false; // пользователь не на связи — сообщение всё равно сохранено в истории через REST
}

function isOnline(userId) {
  return onlineUsers.has(userId);
}

function attachWebSocketServer(httpServer) {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws, req) => {
    // Клиент подключается так: wss://<адрес сервера>/ws?token=<JWT-токен>
    const url = new URL(req.url, 'http://localhost');
    const token = url.searchParams.get('token');
    const userId = token ? verifyToken(token) : null;

    if (!userId) {
      ws.close(4001, 'Неверный или отсутствующий токен авторизации');
      return;
    }

    onlineUsers.set(userId, ws);
    ws.send(JSON.stringify({ type: 'connected', userId }));

    // Периодическая перекличка (heartbeat) — обсуждали это ранее как необходимость
    // знать, что узел/клиент ещё жив, а не просто "висит" в памяти сервера
    const heartbeat = setInterval(() => {
      if (ws.readyState === ws.OPEN) ws.ping();
    }, 25000);

    ws.on('message', (raw) => {
      let data;
      try {
        data = JSON.parse(raw.toString());
      } catch (e) {
        return;
      }
      // Простейший relay: клиент может попросить переслать произвольный сигнал другому
      // онлайн-пользователю (используется, например, для звонков/индикатора "печатает")
      if (data.type === 'relay' && data.toUserId) {
        notifyUser(data.toUserId, { ...data.payload, fromUserId: userId });
      }
    });

    ws.on('close', () => {
      clearInterval(heartbeat);
      onlineUsers.delete(userId);
    });
  });

  return wss;
}

module.exports = { attachWebSocketServer, notifyUser, isOnline, onlineUsers };
