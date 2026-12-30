const express = require('express');
const config = require('../config');
const { HttpError } = require('../errors');
const { authenticate, requireRole, isStaff } = require('../auth');

// B only moves forward: pending -> confirmed -> completed, or cancelled.
const TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

module.exports = ({ repo, cache, realtime }) => {
  const r = express.Router();
  r.use(authenticate);

  const mustOwnOrStaff = (b, user) => {
    if (!b) throw new HttpError(404, 'NOT_FOUND', 'Booking not found');
    if (!isStaff(user) && b.userId !== user.id) {
      throw new HttpError(403, 'FORBIDDEN', 'You can only access your own bookings');
    }
  };

  async function changeStatus(booking, next, user) {
    if (!TRANSITIONS[booking.status].includes(next)) {
      throw new HttpError(409, 'INVALID_TRANSITION',
        `Cannot move booking from '${booking.status}' to '${next}'`, { allowed: TRANSITIONS[booking.status] });
    }
    const updated = await repo.bookings.setStatus(booking.id, next, user.id);
    realtime.bookingEvent('booking:updated', updated);
    if (next === 'cancelled') realtime.slotReleased(updated);
    return updated;
  }

  // CREATE - students only
  r.post('/bookings', requireRole('student'), async (req, res) => {
    const { roomId, startTime, endTime, purpose } = req.body || {};
    if (!roomId || !startTime || !endTime) throw new HttpError(422, 'VALIDATION', 'roomId, startTime and endTime are required');
    const start = new Date(startTime);
    const end = new Date(endTime);
    if (isNaN(start) || isNaN(end)) throw new HttpError(422, 'VALIDATION', 'startTime/endTime must be valid ISO 8601 dates');
    if (end <= start) throw new HttpError(422, 'VALIDATION', 'endTime must be after startTime');
    if (start < new Date(Date.now() - 60_000)) throw new HttpError(422, 'VALIDATION', 'startTime cannot be in the past');
    const minutes = (end - start) / 60000;
    if (minutes > config.maxBookingMinutes) {
      throw new HttpError(422, 'VALIDATION', `A booking can be at most ${config.maxBookingMinutes} minutes`);
    }
    const room = await repo.rooms.get(roomId);
    if (!room) throw new HttpError(422, 'VALIDATION', 'Study room not found');
    if (!room.isActive) throw new HttpError(422, 'ROOM_UNAVAILABLE', 'This room is not open for booking');

    // Check + insert must be atomic, otherwise two students can grab the same slot.
    const booking = await cache.withLock(`room:${roomId}`, async () => {
      const clash = await repo.bookings.findOverlap(roomId, start, end);
      if (clash) {
        throw new HttpError(409, 'SLOT_OVERLAP', 'Time slot overlaps another booking',
          { conflict: { startTime: clash.startTime, endTime: clash.endTime } });
      }
      const me = await repo.users.findById(req.user.id);
      return repo.bookings.create({
        userId: req.user.id, userName: me ? me.name : req.user.name,
        roomId, roomName: room.name, startTime: start, endTime: end,
        purpose: purpose ? String(purpose).slice(0, 200) : '', status: 'pending',
        history: [{ status: 'pending', at: new Date(), by: req.user.id }],
      });
    });

    realtime.slotTaken(booking);                       // everyone: availability changed
    realtime.bookingEvent('booking:created', booking); // owner + staff only
    res.status(201).json({ booking });
  });

  // LIST - student: only own. staff/admin: all (optional ?status= & ?roomId=)
  r.get('/bookings', async (req, res) => {
    const filter = { status: req.query.status, roomId: req.query.roomId };
    if (!isStaff(req.user)) filter.userId = req.user.id;
    res.json({ bookings: await repo.bookings.list(filter) });
  });

  // Lab Final: GET /bookings/mine - student only, newest first
  r.get('/bookings/mine', requireRole('student'), async (req, res) => {
    const data = (await repo.bookings.list({ userId: req.user.id }))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json({ data, bookings: data });
  });

  r.get('/bookings/:id', async (req, res) => {
    const b = await repo.bookings.get(req.params.id);
    mustOwnOrStaff(b, req.user);
    res.json({ booking: b });
  });

  // Status change - staff only (Lab Final contract). Forward-only transitions.
  // Students cancel their own booking with DELETE /bookings/:id instead.
  r.patch('/bookings/:id/status', requireRole('staff', 'admin'), async (req, res) => {
    const { status } = req.body || {};
    if (!Object.keys(TRANSITIONS).includes(status)) throw new HttpError(400, 'VALIDATION', 'status must be pending, confirmed, completed or cancelled');
    const b = await repo.bookings.get(req.params.id);
    mustOwnOrStaff(b, req.user);
    if (!isStaff(req.user) && status !== 'cancelled') {
      throw new HttpError(403, 'FORBIDDEN', 'Students can only cancel their own bookings');
    }
    res.json({ booking: await changeStatus(b, status, req.user) });
  });

  // Cancel (soft-delete: the record is kept, status becomes 'cancelled')
  r.delete('/bookings/:id', async (req, res) => {
    const b = await repo.bookings.get(req.params.id);
    mustOwnOrStaff(b, req.user);
    res.json({ booking: await changeStatus(b, 'cancelled', req.user) });
  });

  return r;
};
