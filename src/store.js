// In-memory хранилище данных.
// Для тестового запуска на Render это нормально: просто и без настройки БД.
// МИНУС: при перезапуске сервера (деплой, засыпание на free-тарифе) все данные обнуляются.
// Когда понадобится постоянное хранение — этот файл меняется на обращения к настоящей БД
// (например PostgreSQL, который Render тоже даёт бесплатным тестовым тарифом),
// остальной код (routes, websocket) трогать не придётся, если сохранить те же названия функций.

const db = {
  users: new Map(),        // username -> { id, username, passwordHash, name, bio, avatarLetter, createdAt }
  friends: new Map(),      // userId -> Set(friendUserId)
  friendRequests: new Map(),// userId -> [{ id, fromUserId, fromUsername, createdAt }]
  chats: new Map(),        // chatId -> { id, type, name, memberIds:[], createdAt }
  messages: new Map(),     // chatId -> [{ id, fromUserId, text, media, time }]
  calls: new Map(),        // userId -> [{ id, withUserId, withName, dir, video, seconds, time }]
  sessions: new Map(),     // token -> userId
};

function createUser({ username, passwordHash, name }) {
  const id = 'u_' + Date.now() + '_' + Math.floor(Math.random() * 10000);
  const user = {
    id,
    username,
    passwordHash,
    name: name || username,
    bio: '',
    avatarLetter: username[0].toUpperCase(),
    createdAt: new Date().toISOString(),
  };
  db.users.set(username, user);
  db.friends.set(id, new Set());
  db.friendRequests.set(id, []);
  db.calls.set(id, []);
  return user;
}

function getUserByUsername(username) {
  return db.users.get(username) || null;
}

function getUserById(id) {
  for (const u of db.users.values()) {
    if (u.id === id) return u;
  }
  return null;
}

function publicUser(user) {
  if (!user) return null;
  const { passwordHash, ...rest } = user;
  return rest;
}

module.exports = { db, createUser, getUserByUsername, getUserById, publicUser };
