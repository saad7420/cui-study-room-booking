// Socket.IO layer. Rooms (channels):
//   user:<id>  - private channel, a student only ever receives their own booking updates
//   staff      - staff + admin receive every booking update
//   (broadcast) - availability events go to every connected client
const { Server } = require('socket.io');
const { verify, isStaff } = require('./auth');

function createRealtime(httpServer, { redis } = {}) {
  const io = new Server(httpServer, { cors: { origin: '*' } });

  let pub = null;
  let sub = null;
  if (redis) {
    const { createAdapter } = require('@socket.io/redis-adapter');
    // The adapter needs its own pub/sub connections with normal queueing behaviour
    // (the cache client is created with enableOfflineQueue:false).
    const opts = { lazyConnect: false, enableOfflineQueue: true, maxRetriesPerRequest: null, retryStrategy: (n) => Math.min(n * 200, 2000) };
    pub = redis.duplicate(opts);
    sub = redis.duplicate(opts);
    pub.on('error', () => {}); sub.on('error', () => {});
    io.adapter(createAdapter(pub, sub));
  }

  // Handshake auth: token must be a valid JWT.
  io.use((socket, next) => {
    try {
      socket.data.user = verify(socket.handshake.auth?.token || '');
      next();
    } catch {
      next(new Error('UNAUTHENTICATED'));
    }
  });

  io.on('connection', (socket) => {
    const u = socket.data.user;
    socket.join(`user:${u.id}`);
    if (isStaff(u)) socket.join('staff');
    socket.emit('connected', { userId: u.id, role: u.role });
  });

  const slim = (b) => ({ id: b.id, roomId: b.roomId, roomName: b.roomName, userId: b.userId,
    userName: b.userName, startTime: b.startTime, endTime: b.endTime, status: b.status, purpose: b.purpose });

  return {
    io,
    // Booking changes: owner + staff only.
    bookingEvent(event, booking) {
      io.to(`user:${booking.userId}`).to('staff').emit(event, slim(booking));
    },
    // Availability changes: everyone. Payload deliberately has NO user info.
    slotTaken(b) {
      io.emit('slot:taken', { roomId: b.roomId, startTime: b.startTime, endTime: b.endTime });
    },
    slotReleased(b) {
      io.emit('slot:released', { roomId: b.roomId, startTime: b.startTime, endTime: b.endTime });
    },
    roomChanged(type, room) { io.emit('room:changed', { type, room }); },
    async close() {
      await new Promise((r) => io.close(r));
      await Promise.all([pub, sub].filter(Boolean).map((c) => c.quit().catch(() => {})));
    },
  };
}

module.exports = createRealtime;
