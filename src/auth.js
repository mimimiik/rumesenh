const jwt = require('jsonwebtoken');

// В реальном проде этот секрет обязательно должен приходить из переменной окружения Render
// (Settings -> Environment -> Add Environment Variable -> JWT_SECRET),
// чтобы он не лежал в открытом коде на GitHub. Если переменная не задана,
// используется значение по умолчанию — ТОЛЬКО для теста, не для продакшена.
const JWT_SECRET = process.env.JWT_SECRET || 'rumesen-test-secret-change-me';

function signToken(userId) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '30d' });
}

function verifyToken(token) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    return decoded.userId;
  } catch (e) {
    return null;
  }
}

// Express middleware: проверяет заголовок Authorization: Bearer <token>
function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Требуется авторизация' });
  }
  const userId = verifyToken(token);
  if (!userId) {
    return res.status(401).json({ error: 'Недействительный или истёкший токен' });
  }
  req.userId = userId;
  next();
}

module.exports = { signToken, verifyToken, authMiddleware };
