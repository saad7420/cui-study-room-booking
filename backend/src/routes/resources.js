const express = require('express');
const { HttpError } = require('../errors');

// Lab Final contract: the catalogue (A = study rooms) is PUBLIC and paginated.
//   GET /resources?page=&limit=&q=   -> { data, meta: { page, limit, total, totalPages } }
//   GET /resources/:id               -> { data } or 404
// It reuses the same Redis cache-aside key as /rooms.
const LIST_KEY = 'rooms:list';
const ONE_KEY = (id) => `rooms:${id}`;

const toResource = (r) => ({
  id: r.id,
  name: r.name,
  building: r.building || '',
  floor: r.floor ?? null,
  capacity: r.capacity,
  amenities: r.amenities || [],
  description: r.description || '',
  available: !!r.isActive,
});

module.exports = ({ repo, cache }) => {
  const r = express.Router();

  r.get('/resources', async (req, res) => {
    let rooms = await cache.get(LIST_KEY);
    res.set('X-Cache', rooms ? 'HIT' : 'MISS');
    if (!rooms) {
      rooms = await repo.rooms.list();
      await cache.set(LIST_KEY, rooms);
    }
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 6));
    const q = String(req.query.q || '').trim().toLowerCase();

    let list = rooms.filter((x) => x.isActive);
    if (q) {
      list = list.filter((x) => `${x.name} ${x.building || ''} ${(x.amenities || []).join(' ')}`
        .toLowerCase().includes(q));
    }
    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const data = list.slice((page - 1) * limit, page * limit).map(toResource);
    res.json({ data, meta: { page, limit, total, totalPages } });
  });

  r.get('/resources/:id', async (req, res) => {
    let room = await cache.get(ONE_KEY(req.params.id));
    if (!room) {
      room = await repo.rooms.get(req.params.id);
      if (room) await cache.set(ONE_KEY(req.params.id), room);
    }
    if (!room || !room.isActive) throw new HttpError(404, 'NOT_FOUND', 'Study room not found');
    res.json({ data: toResource(room) });
  });

  return r;
};
