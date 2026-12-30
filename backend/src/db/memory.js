// In-memory repository: same interface as the MongoDB one. Used for demo/tests
// when MONGO_URI is not set.
const crypto = require('crypto');

const ACTIVE = ['pending', 'confirmed'];

module.exports = function createMemoryRepo() {
  const users = new Map();
  const rooms = new Map();
  const bookings = new Map();
  const now = () => new Date();
  const copy = (o) => (o ? structuredClone(o) : null);

  return {
    kind: 'memory',
    async connect() {},
    async disconnect() {},

    users: {
      async create(data) {
        const u = { id: crypto.randomUUID(), createdAt: now(), ...data };
        users.set(u.id, u);
        return copy(u);
      },
      async findByEmail(email) {
        return copy([...users.values()].find((u) => u.email === email));
      },
      // Login identifier can be the email or the username (exam: student1 / staff1)
      async findByLogin(login) {
        return copy([...users.values()].find((u) => u.email === login || u.username === login));
      },
      async findById(id) { return copy(users.get(id)); },
      async list() { return [...users.values()].map(copy); },
      async setRole(id, role) {
        const u = users.get(id);
        if (!u) return null;
        u.role = role;
        return copy(u);
      },
    },

    rooms: {
      async list() {
        return [...rooms.values()].sort((a, b) => a.name.localeCompare(b.name)).map(copy);
      },
      async get(id) { return copy(rooms.get(id)); },
      async create(data) {
        const r = { id: crypto.randomUUID(), createdAt: now(), updatedAt: now(), ...data };
        rooms.set(r.id, r);
        return copy(r);
      },
      async update(id, patch) {
        const r = rooms.get(id);
        if (!r) return null;
        Object.assign(r, patch, { updatedAt: now() });
        return copy(r);
      },
      async remove(id) { return rooms.delete(id); },
    },

    bookings: {
      async create(data) {
        const b = { id: crypto.randomUUID(), createdAt: now(), updatedAt: now(), ...data };
        bookings.set(b.id, b);
        return copy(b);
      },
      async get(id) { return copy(bookings.get(id)); },
      async list(filter = {}) {
        return [...bookings.values()]
          .filter((b) => (!filter.userId || b.userId === filter.userId)
            && (!filter.roomId || b.roomId === filter.roomId)
            && (!filter.status || b.status === filter.status))
          .sort((a, b) => a.startTime - b.startTime)
          .map(copy);
      },
      // Active (pending/confirmed) booking in the same room whose interval
      // intersects [start, end). Touching edges do not count as overlap.
      async findOverlap(roomId, start, end) {
        const hit = [...bookings.values()].find((b) => b.roomId === roomId
          && ACTIVE.includes(b.status) && b.startTime < end && b.endTime > start);
        return copy(hit);
      },
      async activeSlots(roomId, from, to) {
        return [...bookings.values()]
          .filter((b) => b.roomId === roomId && ACTIVE.includes(b.status)
            && b.startTime < to && b.endTime > from)
          .sort((a, b) => a.startTime - b.startTime)
          .map((b) => ({ startTime: b.startTime, endTime: b.endTime, status: b.status }));
      },
      async countActiveFuture(roomId) {
        return [...bookings.values()].filter((b) => b.roomId === roomId
          && ACTIVE.includes(b.status) && b.endTime > now()).length;
      },
      async setStatus(id, status, by) {
        const b = bookings.get(id);
        if (!b) return null;
        b.status = status;
        b.updatedAt = now();
        b.history.push({ status, at: now(), by });
        return copy(b);
      },
    },
  };
};
