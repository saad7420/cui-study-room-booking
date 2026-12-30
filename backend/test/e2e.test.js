// End-to-end tests for the 7 rules of the lab brief (Variant 2).
// Uses the in-memory DB; uses real Redis if REDIS_URL is set (else in-process cache).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { io: ioc } = require('socket.io-client');
const Cache = require('../src/cache');
const createApp = require('../src/app');
const seed = require('../src/seed');
const createMemoryRepo = require('../src/db/memory');

let server, base, cache, repo, realtime;
const tok = {};
const H = (t) => ({ 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) });
const api = async (method, url, token, body) => {
  const res = await fetch(base + url, { method, headers: H(token), body: body ? JSON.stringify(body) : undefined });
  let json = null;
  try { json = await res.json(); } catch { /* 204 */ }
  return { status: res.status, json, headers: res.headers };
};
const hour = (h) => new Date(Date.now() + h * 3600e3).toISOString();
const connect = (token) => new Promise((resolve, reject) => {
  const s = ioc(base, { auth: { token }, transports: ['websocket'], reconnection: false });
  s.on('connect', () => resolve(s));
  s.on('connect_error', reject);
});
const waitFor = (s, ev, ms = 1500) => new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error(`timeout waiting for ${ev}`)), ms);
  s.once(ev, (d) => { clearTimeout(t); resolve(d); });
});
const silent = (s, ev, ms = 400) => new Promise((resolve, reject) => {
  const t = setTimeout(resolve, ms);
  s.once(ev, (d) => { clearTimeout(t); reject(new Error(`unexpected ${ev}: ${JSON.stringify(d)}`)); });
});

before(async () => {
  repo = createMemoryRepo();
  cache = await new Cache(process.env.REDIS_URL || '', 60).init();
  await cache.redis?.flushdb();
  await seed(repo);
  const app = createApp({ repo, cache });
  server = app.server;
  realtime = app.realtime;
  await new Promise((r) => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}`;
  tok.admin = (await api('POST', '/api/v1/auth/login', null, { email: 'admin@cui.edu.pk', password: 'admin123' })).json.token;
  tok.staff = (await api('POST', '/api/v1/auth/login', null, { email: 'staff@cui.edu.pk', password: 'staff123' })).json.token;
  tok.s1 = (await api('POST', '/api/v1/auth/login', null, { email: 'student@cui.edu.pk', password: 'student123' })).json.token;
  const r2 = await api('POST', '/api/v1/auth/register', null, { name: 'Second Student', email: 's2@cui.edu.pk', password: 'secret12' });
  assert.equal(r2.status, 201);
  assert.equal(r2.json.user.role, 'student'); // self-registration can never create staff
  tok.s2 = r2.json.token;
});

after(async () => { await realtime.close(); await cache.close(); });

test('auth: no token -> 401, bad token -> 401', async () => {
  assert.equal((await api('GET', '/api/v1/rooms')).status, 401);
  assert.equal((await api('GET', '/api/v1/rooms', 'garbage')).status, 401);
  assert.equal((await api('POST', '/api/v1/auth/login', null, { email: 'admin@cui.edu.pk', password: 'x' })).status, 401);
});

test('rule 1: staff full CRUD on rooms, students read-only', async () => {
  const body = { name: 'Test Room', building: 'T', capacity: 5, amenities: 'AC, Whiteboard' };
  assert.equal((await api('POST', '/api/v1/rooms', tok.s1, body)).status, 403);
  const c = await api('POST', '/api/v1/rooms', tok.staff, body);
  assert.equal(c.status, 201);
  assert.deepEqual(c.json.room.amenities, ['AC', 'Whiteboard']);
  const id = c.json.room.id;
  assert.equal((await api('POST', '/api/v1/rooms', tok.staff, body)).status, 409); // duplicate name
  assert.equal((await api('GET', `/api/v1/rooms/${id}`, tok.s1)).status, 200);      // student can read
  assert.equal((await api('PUT', `/api/v1/rooms/${id}`, tok.s1, { capacity: 9 })).status, 403);
  const u = await api('PUT', `/api/v1/rooms/${id}`, tok.staff, { capacity: 9 });
  assert.equal(u.status, 200);
  assert.equal(u.json.room.capacity, 9);
  assert.equal((await api('DELETE', `/api/v1/rooms/${id}`, tok.s1)).status, 403);
  assert.equal((await api('DELETE', `/api/v1/rooms/${id}`, tok.admin)).status, 204);
  assert.equal((await api('GET', `/api/v1/rooms/${id}`, tok.s1)).status, 404);
  assert.equal((await api('POST', '/api/v1/rooms', tok.staff, { name: 'x', capacity: 0 })).status, 400);
});

test('rule 6: room reads are cached and invalidated on write', async () => {
  const a = await api('GET', '/api/v1/rooms', tok.s1);
  const b = await api('GET', '/api/v1/rooms', tok.s1);
  assert.equal(b.headers.get('x-cache'), 'HIT');
  assert.ok(['HIT', 'MISS'].includes(a.headers.get('x-cache')));
  const created = await api('POST', '/api/v1/rooms', tok.staff, { name: 'Cache Probe', capacity: 2 });
  const after1 = await api('GET', '/api/v1/rooms', tok.s1);
  assert.equal(after1.headers.get('x-cache'), 'MISS');               // invalidated
  assert.ok(after1.json.rooms.some((r) => r.name === 'Cache Probe')); // fresh data, not stale
  const again = await api('GET', '/api/v1/rooms', tok.s1);
  assert.equal(again.headers.get('x-cache'), 'HIT');
  await api('DELETE', `/api/v1/rooms/${created.json.room.id}`, tok.staff);
});

test('rules 2,3,4,5: booking lifecycle, ownership, overlap 409, transitions', async () => {
  const rooms = (await api('GET', '/api/v1/rooms', tok.s1)).json.rooms;
  const room = rooms[0];
  const other = rooms[1];

  // students create; staff/admin cannot
  assert.equal((await api('POST', '/api/v1/bookings', tok.staff, { roomId: room.id, startTime: hour(48), endTime: hour(49) })).status, 403);
  // validation
  assert.equal((await api('POST', '/api/v1/bookings', tok.s1, { roomId: room.id, startTime: hour(3), endTime: hour(2) })).status, 422);
  assert.equal((await api('POST', '/api/v1/bookings', tok.s1, { roomId: room.id, startTime: hour(-5), endTime: hour(-4) })).status, 422);
  assert.equal((await api('POST', '/api/v1/bookings', tok.s1, { roomId: room.id, startTime: hour(2), endTime: hour(20) })).status, 422);

  const b1 = await api('POST', '/api/v1/bookings', tok.s1, { roomId: room.id, startTime: hour(10), endTime: hour(12) });
  assert.equal(b1.status, 201);
  assert.equal(b1.json.booking.status, 'pending');
  const id1 = b1.json.booking.id;

  // 409: overlaps (partial front, partial back, contained, containing, identical)
  for (const [s, e] of [[9, 11], [11, 13], [10.5, 11.5], [9.5, 12.5], [10, 12]]) {
    const r = await api('POST', '/api/v1/bookings', tok.s2, { roomId: room.id, startTime: hour(s), endTime: hour(e) });
    assert.equal(r.status, 409, `overlap ${s}-${e}: got ${r.status} ${JSON.stringify(r.json)}`);
    assert.equal(r.json.error.code, 'SLOT_OVERLAP');
  }
  // allowed: touching edges, other room
  assert.equal((await api('POST', '/api/v1/bookings', tok.s2, { roomId: room.id, startTime: hour(12), endTime: hour(13) })).status, 201);
  assert.equal((await api('POST', '/api/v1/bookings', tok.s2, { roomId: other.id, startTime: hour(10), endTime: hour(12) })).status, 201);

  // rule 2: only own B
  assert.equal((await api('GET', `/api/v1/bookings/${id1}`, tok.s2)).status, 403);
  assert.equal((await api('DELETE', `/api/v1/bookings/${id1}`, tok.s2)).status, 403);
  assert.equal((await api('PATCH', `/api/v1/bookings/${id1}/status`, tok.s2, { status: 'cancelled' })).status, 403);
  assert.equal((await api('GET', `/api/v1/bookings/${id1}`, tok.s1)).status, 200);
  const mine1 = (await api('GET', '/api/v1/bookings', tok.s1)).json.bookings;
  assert.ok(mine1.length >= 1 && mine1.every((b) => b.userName === 'Saad Mehmood'));
  const mine2 = (await api('GET', '/api/v1/bookings', tok.s2)).json.bookings;
  assert.ok(mine2.every((b) => b.userName === 'Second Student'));

  // rule 3: staff list all + nested per-room; students blocked from nested
  const all = (await api('GET', '/api/v1/bookings', tok.staff)).json.bookings;
  assert.ok(all.length >= 3);
  const nested = await api('GET', `/api/v1/rooms/${room.id}/bookings`, tok.staff);
  assert.equal(nested.status, 200);
  assert.ok(nested.json.bookings.every((b) => b.roomId === room.id));
  assert.equal((await api('GET', `/api/v1/rooms/${room.id}/bookings`, tok.s1)).status, 403);

  // rule 4: forward-only
  assert.equal((await api('PATCH', `/api/v1/bookings/${id1}/status`, tok.s1, { status: 'confirmed' })).status, 403); // student can't confirm
  assert.equal((await api('PATCH', `/api/v1/bookings/${id1}/status`, tok.staff, { status: 'completed' })).status, 409); // skip confirmed
  assert.equal((await api('PATCH', `/api/v1/bookings/${id1}/status`, tok.staff, { status: 'confirmed' })).json.booking.status, 'confirmed');
  assert.equal((await api('PATCH', `/api/v1/bookings/${id1}/status`, tok.staff, { status: 'pending' })).status, 409);   // no going back
  assert.equal((await api('PATCH', `/api/v1/bookings/${id1}/status`, tok.staff, { status: 'completed' })).json.booking.status, 'completed');
  assert.equal((await api('PATCH', `/api/v1/bookings/${id1}/status`, tok.staff, { status: 'cancelled' })).status, 409); // terminal
  assert.equal((await api('PATCH', `/api/v1/bookings/${id1}/status`, tok.staff, { status: 'nonsense' })).status, 400);

  // cancelling frees the slot again
  const b2 = await api('POST', '/api/v1/bookings', tok.s1, { roomId: room.id, startTime: hour(30), endTime: hour(31) });
  assert.equal((await api('POST', '/api/v1/bookings', tok.s2, { roomId: room.id, startTime: hour(30), endTime: hour(31) })).status, 409);
  const del = await api('DELETE', `/api/v1/bookings/${b2.json.booking.id}`, tok.s1);
  assert.equal(del.json.booking.status, 'cancelled');
  assert.equal((await api('POST', '/api/v1/bookings', tok.s2, { roomId: room.id, startTime: hour(30), endTime: hour(31) })).status, 201);

  // availability (any role) exposes slots but no user info
  const av = await api('GET', `/api/v1/rooms/${room.id}/availability`, tok.s2);
  assert.equal(av.status, 200);
  assert.ok(av.json.slots.length >= 1);
  assert.ok(av.json.slots.every((s) => !('userId' in s) && !('userName' in s)));

  // room with upcoming bookings cannot be deleted
  assert.equal((await api('DELETE', `/api/v1/rooms/${other.id}`, tok.staff)).status, 409);
});

test('rule 5: concurrent requests for the same slot -> exactly one wins', async () => {
  const room = (await api('GET', '/api/v1/rooms', tok.s1)).json.rooms[2];
  const results = await Promise.all(Array.from({ length: 12 }, (_, i) =>
    api('POST', '/api/v1/bookings', i % 2 ? tok.s1 : tok.s2, { roomId: room.id, startTime: hour(100), endTime: hour(101) })));
  const codes = results.map((r) => r.status).sort();
  assert.equal(codes.filter((c) => c === 201).length, 1);
  assert.equal(codes.filter((c) => c === 409).length, 11);
});

test('rule 7: live events - slot:taken for everyone, booking events only to owner + staff', async () => {
  const room = (await api('GET', '/api/v1/rooms', tok.s1)).json.rooms[1];
  assert.rejects(() => connect('bad-token')); // socket auth required
  const [s1, s2, staff] = await Promise.all([connect(tok.s1), connect(tok.s2), connect(tok.staff)]);

  // s1 books -> s1 + s2 + staff get slot:taken; only s1 + staff get booking:created; s2 must NOT
  const taken = [waitFor(s1, 'slot:taken'), waitFor(s2, 'slot:taken'), waitFor(staff, 'slot:taken')];
  const created = [waitFor(s1, 'booking:created'), waitFor(staff, 'booking:created')];
  const leak = silent(s2, 'booking:created');
  const b = await api('POST', '/api/v1/bookings', tok.s1, { roomId: room.id, startTime: hour(200), endTime: hour(201) });
  assert.equal(b.status, 201);
  const payloads = await Promise.all(taken);
  assert.deepEqual(Object.keys(payloads[1]).sort(), ['endTime', 'roomId', 'startTime']); // no user data to other students
  assert.equal(payloads[1].roomId, room.id);
  await Promise.all(created);
  await leak;

  // staff confirms -> s1 + staff get booking:updated, s2 does not
  const upd = [waitFor(s1, 'booking:updated'), waitFor(staff, 'booking:updated')];
  const leak2 = silent(s2, 'booking:updated');
  await api('PATCH', `/api/v1/bookings/${b.json.booking.id}/status`, tok.staff, { status: 'confirmed' });
  const [u1] = await Promise.all(upd);
  assert.equal(u1.status, 'confirmed');
  await leak2;

  // cancel -> everyone gets slot:released
  const rel = [waitFor(s2, 'slot:released'), waitFor(s1, 'slot:released')];
  await api('DELETE', `/api/v1/bookings/${b.json.booking.id}`, tok.s1);
  await Promise.all(rel);

  // room changes reach everyone
  const rc = waitFor(s2, 'room:changed');
  const nr = await api('POST', '/api/v1/rooms', tok.staff, { name: 'Live Room', capacity: 3 });
  assert.equal((await rc).type, 'created');
  await api('DELETE', `/api/v1/rooms/${nr.json.room.id}`, tok.staff);
  [s1, s2, staff].forEach((s) => s.close());
});

test('admin: manage user roles; others cannot', async () => {
  const users = await api('GET', '/api/v1/users', tok.admin);
  assert.equal(users.status, 200);
  assert.equal((await api('GET', '/api/v1/users', tok.staff)).status, 403);
  const s2 = users.json.users.find((u) => u.email === 's2@cui.edu.pk');
  assert.equal((await api('PATCH', `/api/v1/users/${s2.id}/role`, tok.s1, { role: 'admin' })).status, 403);
  assert.equal((await api('PATCH', `/api/v1/users/${s2.id}/role`, tok.admin, { role: 'staff' })).json.user.role, 'staff');
});

// ---- Lab Final contract ----------------------------------------------------
test('final: username login returns accessToken + role', async () => {
  const s = await api('POST', '/api/v1/auth/login', null, { username: 'student1', password: 'pass1234' });
  assert.equal(s.status, 200);
  assert.ok(s.json.accessToken);
  assert.equal(s.json.user.role, 'student');
  const st = await api('POST', '/api/v1/auth/login', null, { username: 'staff1', password: 'pass1234' });
  assert.equal(st.json.user.role, 'staff');
  assert.equal((await api('POST', '/api/v1/auth/login', null, { username: 'student1', password: 'nope' })).status, 401);
});

test('final: public paginated /resources and 404 detail', async () => {
  const p1 = await api('GET', '/api/v1/resources?page=1&limit=3');
  assert.equal(p1.status, 200);
  assert.equal(p1.json.data.length, 3);
  assert.deepEqual(Object.keys(p1.json.meta).sort(), ['limit', 'page', 'total', 'totalPages']);
  assert.equal(p1.json.meta.totalPages, Math.ceil(p1.json.meta.total / 3));
  const q = await api('GET', '/api/v1/resources?q=library');
  assert.ok(q.json.data.length >= 1 && q.json.data.every((r) => /library/i.test(r.name + r.building)));
  const one = await api('GET', `/api/v1/resources/${p1.json.data[0].id}`);
  assert.equal(one.status, 200);
  assert.equal(one.json.data.id, p1.json.data[0].id);
  assert.equal((await api('GET', '/api/v1/resources/does-not-exist')).status, 404);
});

test('final: /bookings/mine is student-only; PATCH status is staff-only', async () => {
  const st = (await api('POST', '/api/v1/auth/login', null, { username: 'student1', password: 'pass1234' })).json.accessToken;
  const sf = (await api('POST', '/api/v1/auth/login', null, { username: 'staff1', password: 'pass1234' })).json.accessToken;
  const room = (await api('GET', '/api/v1/resources')).json.data[0];
  assert.equal((await api('POST', '/api/v1/bookings', st, { roomId: room.id })).status, 422);
  const b = await api('POST', '/api/v1/bookings', st, { roomId: room.id, startTime: hour(300), endTime: hour(301) });
  assert.equal(b.status, 201);
  const mine = await api('GET', '/api/v1/bookings/mine', st);
  assert.equal(mine.status, 200);
  assert.ok(mine.json.data.some((x) => x.id === b.json.booking.id));
  assert.equal((await api('GET', '/api/v1/bookings/mine', sf)).status, 403);
  assert.equal((await api('GET', '/api/v1/bookings/mine')).status, 401);
  assert.equal((await api('PATCH', `/api/v1/bookings/${b.json.booking.id}/status`, st, { status: 'cancelled' })).status, 403);
  assert.equal((await api('PATCH', `/api/v1/bookings/${b.json.booking.id}/status`, sf, { status: 'confirmed' })).status, 200);
});
