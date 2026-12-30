const express = require('express');
const { HttpError } = require('../errors');
const { authenticate, requireRole } = require('../auth');

const LIST_KEY = 'rooms:list';
const ONE_KEY = (id) => `rooms:${id}`;

module.exports = ({ repo, cache, realtime }) => {
  const r = express.Router();
  r.use(authenticate);

  const clean = (b, partial = false) => {
    const out = {};
    const num = (v, f) => { const n = Number(v); if (!Number.isFinite(n)) throw new HttpError(400, 'VALIDATION', `${f} must be a number`); return n; };
    if (!partial || b.name !== undefined) {
      if (!b.name || !String(b.name).trim()) throw new HttpError(400, 'VALIDATION', 'name is required');
      out.name = String(b.name).trim();
    }
    if (!partial || b.capacity !== undefined) {
      const c = num(b.capacity, 'capacity');
      if (!Number.isInteger(c) || c < 1) throw new HttpError(400, 'VALIDATION', 'capacity must be an integer >= 1');
      out.capacity = c;
    }
    if (b.building !== undefined) out.building = String(b.building).trim();
    if (b.floor !== undefined && b.floor !== '') out.floor = num(b.floor, 'floor');
    if (b.description !== undefined) out.description = String(b.description);
    if (b.isActive !== undefined) out.isActive = !!b.isActive;
    if (b.amenities !== undefined) {
      out.amenities = (Array.isArray(b.amenities) ? b.amenities : String(b.amenities).split(','))
        .map((s) => String(s).trim()).filter(Boolean);
    }
    return out;
  };

  const invalidate = (id) => cache.del(LIST_KEY, ONE_KEY(id));

  // READ (everyone) - the hottest read, so cache-aside in Redis.
  r.get('/rooms', async (req, res) => {
    let rooms = await cache.get(LIST_KEY);
    res.set('X-Cache', rooms ? 'HIT' : 'MISS');
    if (!rooms) {
      rooms = await repo.rooms.list();
      await cache.set(LIST_KEY, rooms);
    }
    const { q, minCapacity } = req.query;
    if (q) rooms = rooms.filter((x) => `${x.name} ${x.building || ''}`.toLowerCase().includes(String(q).toLowerCase()));
    if (minCapacity) rooms = rooms.filter((x) => x.capacity >= Number(minCapacity));
    if (req.user.role === 'student') rooms = rooms.filter((x) => x.isActive);
    res.json({ rooms });
  });

  r.get('/rooms/:id', async (req, res) => {
    let room = await cache.get(ONE_KEY(req.params.id));
    res.set('X-Cache', room ? 'HIT' : 'MISS');
    if (!room) {
      room = await repo.rooms.get(req.params.id);
      if (!room) throw new HttpError(404, 'NOT_FOUND', 'Study room not found');
      await cache.set(ONE_KEY(req.params.id), room);
    }
    if (req.user.role === 'student' && !room.isActive) throw new HttpError(404, 'NOT_FOUND', 'Study room not found');
    res.json({ room });
  });

  // Availability: which slots are already taken. Not cached - it must be exact,
  // and it is the source of truth for the 409 check.
  r.get('/rooms/:id/availability', async (req, res) => {
    const room = await repo.rooms.get(req.params.id);
    if (!room) throw new HttpError(404, 'NOT_FOUND', 'Study room not found');
    const from = req.query.from ? new Date(req.query.from) : new Date();
    const to = req.query.to ? new Date(req.query.to) : new Date(from.getTime() + 7 * 864e5);
    if (isNaN(from) || isNaN(to) || to <= from) throw new HttpError(400, 'VALIDATION', 'from/to must be valid ISO dates with to > from');
    const slots = await repo.bookings.activeSlots(room.id, from, to);
    res.json({ roomId: room.id, from, to, slots }); // no user info on purpose
  });

  // CRUD (staff + admin)
  r.post('/rooms', requireRole('staff', 'admin'), async (req, res) => {
    const data = clean(req.body || {});
    const dup = (await repo.rooms.list()).find((x) => x.name.toLowerCase() === data.name.toLowerCase());
    if (dup) throw new HttpError(409, 'ROOM_EXISTS', 'A room with this name already exists');
    const room = await repo.rooms.create({ isActive: true, amenities: [], ...data, createdBy: req.user.id });
    await invalidate(room.id);
    realtime.roomChanged('created', room);
    res.status(201).json({ room });
  });

  r.put('/rooms/:id', requireRole('staff', 'admin'), async (req, res) => {
    const patch = clean(req.body || {}, true);
    const room = await repo.rooms.update(req.params.id, patch);
    if (!room) throw new HttpError(404, 'NOT_FOUND', 'Study room not found');
    await invalidate(room.id);
    realtime.roomChanged('updated', room);
    res.json({ room });
  });

  r.delete('/rooms/:id', requireRole('staff', 'admin'), async (req, res) => {
    const room = await repo.rooms.get(req.params.id);
    if (!room) throw new HttpError(404, 'NOT_FOUND', 'Study room not found');
    if (await repo.bookings.countActiveFuture(room.id)) {
      throw new HttpError(409, 'ROOM_HAS_BOOKINGS', 'Room has upcoming pending/confirmed bookings; cancel them first or deactivate the room');
    }
    await repo.rooms.remove(room.id);
    await invalidate(room.id);
    realtime.roomChanged('deleted', room);
    res.status(204).end();
  });

  // Nested URI: staff list the bookings of ONE room
  r.get('/rooms/:id/bookings', requireRole('staff', 'admin'), async (req, res) => {
    const room = await repo.rooms.get(req.params.id);
    if (!room) throw new HttpError(404, 'NOT_FOUND', 'Study room not found');
    const bookings = await repo.bookings.list({ roomId: room.id, status: req.query.status });
    res.json({ room: { id: room.id, name: room.name }, bookings });
  });

  return r;
};
