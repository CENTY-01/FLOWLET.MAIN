import { verifyToken } from '../middleware/auth.js';

// Each authenticated socket joins a private room keyed by user id, so
// wallet events (money received, request incoming, etc.) can be pushed
// straight to the right person without broadcasting to everyone.
export function registerSocketHandlers(io) {
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    const payload = token ? verifyToken(token) : null;
    if (!payload) return next(new Error('unauthorized'));
    socket.user = { id: payload.sub, username: payload.username, name: payload.name };
    next();
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.user.id}`);
    socket.emit('connected', { message: 'Live wallet connection established' });

    socket.on('disconnect', () => {
      socket.leave(`user:${socket.user.id}`);
    });
  });
}
