/* CUI Study Room Booking - plain JS client */
const API = '/api/v1';
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (d) => new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
const isStaff = () => state.user && ['staff', 'admin'].includes(state.user.role);

const state = {
  token: localStorage.getItem('token'), user: null, socket: null, view: 'rooms',
  rooms: [], cache: '', bookings: [], users: [], filters: { roomId: '', status: '' },
  bookRoom: null, flashId: null,
};

/* ---------- HTTP ---------- */
async function api(method, url, body) {
  const res = await fetch(API + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (res.status === 401 && state.user && !url.startsWith('/auth/')) { logout(); }
  if (!res.ok) {
    const e = new Error(data.error?.message || `Request failed (${res.status})`);
    e.status = res.status; e.data = data.error || {};
    throw e;
  }
  data._cache = res.headers.get('X-Cache');
  return data;
}

function toast(msg, err) {
  const t = document.createElement('div');
  t.className = 'toast' + (err ? ' err' : '');
  t.textContent = msg;
  $('#toasts').append(t);
  setTimeout(() => t.remove(), 4500);
}

/* ---------- Auth ---------- */
function show(id, on) { $(id).classList.toggle('hidden', !on); }

$('#authTabs').onclick = (e) => {
  const tab = e.target.dataset.tab; if (!tab) return;
  document.querySelectorAll('#authTabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  show('#loginForm', tab === 'login'); show('#registerForm', tab === 'register'); $('#authError').textContent = '';
};
document.querySelectorAll('[data-demo]').forEach((b) => b.onclick = () => {
  const [em, pw] = b.dataset.demo.split('|');
  $('#loginForm [name=email]').value = em; $('#loginForm [name=password]').value = pw;
});

async function doAuth(path, form) {
  $('#authError').textContent = '';
  try {
    const { token, user } = await api('POST', path, Object.fromEntries(new FormData(form)));
    state.token = token; localStorage.setItem('token', token);
    state.user = user; startApp();
  } catch (err) { $('#authError').textContent = err.message; }
}
$('#loginForm').onsubmit = (e) => { e.preventDefault(); doAuth('/auth/login', e.target); };
$('#registerForm').onsubmit = (e) => { e.preventDefault(); doAuth('/auth/register', e.target); };

function logout() {
  localStorage.removeItem('token'); state.token = null; state.user = null;
  state.socket?.close(); state.socket = null;
  show('#app', false); show('#auth', true);
}
$('#logout').onclick = logout;

/* ---------- App shell ---------- */
async function startApp() {
  show('#auth', false); show('#app', true);
  $('#whoami').innerHTML = `${esc(state.user.name)}<span class="role">${esc(state.user.role)}</span>`;
  const tabs = [['rooms', 'Study rooms'], ['bookings', isStaff() ? 'All bookings' : 'My bookings']];
  if (isStaff()) tabs.push(['manage', 'Manage rooms']);
  if (state.user.role === 'admin') tabs.push(['users', 'Users']);
  $('#nav').innerHTML = tabs.map(([k, l]) => `<button data-v="${k}">${l}</button>`).join('');
  $('#nav').onclick = (e) => { if (e.target.dataset.v) go(e.target.dataset.v); };
  connectSocket();
  go('rooms');
}

async function go(view) {
  state.view = view;
  document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.v === view));
  try {
    if (view === 'rooms' || view === 'manage') await loadRooms();
    if (view === 'bookings') { if (isStaff()) await loadRooms(); await loadBookings(); }
    if (view === 'users') await loadUsers();
  } catch (e) { toast(e.message, true); }
  render();
}

async function loadRooms() {
  const d = await api('GET', '/rooms');
  state.rooms = d.rooms; state.cache = d._cache;
}
async function loadBookings() {
  const q = new URLSearchParams();
  if (state.filters.status) q.set('status', state.filters.status);
  if (isStaff() && state.filters.roomId) q.set('roomId', state.filters.roomId);
  state.bookings = (await api('GET', '/bookings?' + q)).bookings;
}
async function loadUsers() { state.users = (await api('GET', '/users')).users; }

/* ---------- Views ---------- */
function render() {
  const v = $('#view');
  if (state.view === 'rooms') v.innerHTML = roomsView();
  else if (state.view === 'bookings') v.innerHTML = bookingsView();
  else if (state.view === 'manage') v.innerHTML = manageView();
  else if (state.view === 'users') v.innerHTML = usersView();
}

function roomsView() {
  const cache = state.cache ? `<span class="badge ${state.cache === 'HIT' ? 'hit' : 'miss'}" title="Redis cache-aside">cache: ${state.cache}</span>` : '';
  const cards = state.rooms.map((r) => `
    <div class="card">
      <h3>${esc(r.name)} ${r.isActive ? '' : '<span class="badge">closed</span>'}</h3>
      <div class="muted">${esc(r.building || '')}${r.floor != null ? ' · floor ' + esc(r.floor) : ''} · seats ${esc(r.capacity)}</div>
      <div>${esc(r.description || '')}</div>
      <div class="chips">${(r.amenities || []).map((a) => `<span class="chip">${esc(a)}</span>`).join('')}</div>
      <div class="row">
        <button class="btn small" data-act="slots" data-id="${r.id}">Availability</button>
        ${state.user.role === 'student' ? `<button class="btn small primary" data-act="book" data-id="${r.id}" ${r.isActive ? '' : 'disabled'}>Book</button>` : ''}
      </div>
    </div>`).join('');
  return `<div class="panel-head"><h2>Study rooms</h2>${cache}</div>
    ${state.rooms.length ? `<div class="grid">${cards}</div>` : '<div class="empty">No study rooms yet.</div>'}`;
}

function bookingsView() {
  const rooms = isStaff() ? `<select id="fRoom"><option value="">All rooms</option>${state.rooms.map((r) => `<option value="${r.id}" ${state.filters.roomId === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select>` : '';
  const st = ['pending', 'confirmed', 'completed', 'cancelled'];
  const status = `<select id="fStatus"><option value="">Any status</option>${st.map((s) => `<option ${state.filters.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>`;
  const rows = state.bookings.map((b) => `
    <tr data-b="${b.id}" class="${state.flashId === b.id ? 'flash' : ''}">
      <td>${esc(b.roomName)}</td>
      ${isStaff() ? `<td>${esc(b.userName)}</td>` : ''}
      <td>${fmt(b.startTime)}<br><span class="muted">to ${fmt(b.endTime)}</span></td>
      <td>${esc(b.purpose || '—')}</td>
      <td><span class="status ${b.status}">${b.status}</span></td>
      <td class="actions">${actions(b)}</td>
    </tr>`).join('');
  return `<div class="panel-head"><h2>${isStaff() ? 'All bookings' : 'My bookings'}</h2><div class="filters">${rooms}${status}</div></div>
    ${state.bookings.length ? `<table><thead><tr><th>Room</th>${isStaff() ? '<th>Student</th>' : ''}<th>Time</th><th>Purpose</th><th>Status</th><th></th></tr></thead><tbody>${rows}</tbody></table>` : '<div class="empty">No bookings found.</div>'}`;
}
function actions(b) {
  const out = [];
  if (isStaff()) {
    if (b.status === 'pending') out.push(`<button class="btn small ok" data-act="status" data-id="${b.id}" data-s="confirmed">Confirm</button>`);
    if (b.status === 'confirmed') out.push(`<button class="btn small" data-act="status" data-id="${b.id}" data-s="completed">Complete</button>`);
  }
  if (['pending', 'confirmed'].includes(b.status)) out.push(`<button class="btn small bad" data-act="cancel" data-id="${b.id}">Cancel</button>`);
  return out.join('');
}

function manageView() {
  const rows = state.rooms.map((r) => `<tr>
    <td>${esc(r.name)}</td><td>${esc(r.building || '')}</td><td>${esc(r.capacity)}</td>
    <td>${r.isActive ? 'Open' : 'Closed'}</td>
    <td class="actions"><button class="btn small" data-act="edit" data-id="${r.id}">Edit</button>
    <button class="btn small" data-act="roombookings" data-id="${r.id}">Bookings</button>
    <button class="btn small bad" data-act="delroom" data-id="${r.id}">Delete</button></td></tr>`).join('');
  return `<div class="panel-head"><h2>Manage study rooms</h2><button class="btn primary" data-act="newroom">+ New room</button></div>
    ${state.rooms.length ? `<table><thead><tr><th>Name</th><th>Building</th><th>Seats</th><th>State</th><th></th></tr></thead><tbody>${rows}</tbody></table>` : '<div class="empty">No rooms yet.</div>'}`;
}

function usersView() {
  const rows = state.users.map((u) => `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${esc(u.registrationNo || '')}</td>
    <td><select data-act="role" data-id="${u.id}" ${u.id === state.user.id ? 'disabled' : ''}>
    ${['student', 'staff', 'admin'].map((r) => `<option ${u.role === r ? 'selected' : ''}>${r}</option>`).join('')}</select></td></tr>`).join('');
  return `<div class="panel-head"><h2>Users</h2></div>
    <table><thead><tr><th>Name</th><th>Email</th><th>Reg. no.</th><th>Role</th></tr></thead><tbody>${rows}</tbody></table>`;
}

/* ---------- Actions ---------- */
$('#view').onclick = async (e) => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const { act, id } = el.dataset;
  try {
    if (act === 'book' || act === 'slots') openBooking(id, act === 'book');
    else if (act === 'cancel') { if (confirm('Cancel this booking?')) { await api('DELETE', `/bookings/${id}`); } }
    else if (act === 'status') await api('PATCH', `/bookings/${id}/status`, { status: el.dataset.s });
    else if (act === 'newroom') openRoom();
    else if (act === 'edit') openRoom(state.rooms.find((r) => r.id === id));
    else if (act === 'delroom') { if (confirm('Delete this room?')) { await api('DELETE', `/rooms/${id}`); toast('Room deleted'); } }
    else if (act === 'roombookings') {
      state.filters.roomId = id; state.filters.status = ''; await go('bookings');
      // staff nested URI demo: GET /rooms/:id/bookings
      const d = await api('GET', `/rooms/${id}/bookings`); logLine('GET', `/rooms/${id}/bookings → ${d.bookings.length} bookings`);
    }
  } catch (err) { toast(err.message, true); }
};
$('#view').onchange = async (e) => {
  if (e.target.id === 'fRoom') { state.filters.roomId = e.target.value; await loadBookings(); render(); }
  if (e.target.id === 'fStatus') { state.filters.status = e.target.value; await loadBookings(); render(); }
  if (e.target.dataset.act === 'role') {
    try { await api('PATCH', `/users/${e.target.dataset.id}/role`, { role: e.target.value }); toast('Role updated'); }
    catch (err) { toast(err.message, true); }
  }
};

/* Booking dialog */
const bookDlg = $('#bookDlg');
async function openBooking(roomId, canBook) {
  const room = state.rooms.find((r) => r.id === roomId);
  state.bookRoom = room;
  $('#bookTitle').textContent = (canBook ? 'Book: ' : 'Availability: ') + room.name;
  $('#bookForm').querySelectorAll('label,.row .primary').forEach((x) => x.classList.toggle('hidden', !canBook));
  $('#bookError').textContent = '';
  const f = $('#bookForm'); f.reset();
  const s = new Date(Date.now() + 3600e3); s.setMinutes(0, 0, 0);
  const local = (d) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  f.start.value = local(s); f.end.value = local(new Date(+s + 3600e3));
  await refreshSlots();
  bookDlg.showModal();
}
async function refreshSlots(newSlot) {
  if (!state.bookRoom) return;
  const { slots } = await api('GET', `/rooms/${state.bookRoom.id}/availability`);
  $('#slotList').innerHTML = slots.length
    ? slots.map((s) => `<li class="${newSlot && +new Date(s.startTime) === +new Date(newSlot.startTime) ? 'new' : ''}">${fmt(s.startTime)} → ${fmt(s.endTime)} <span class="muted">(${s.status})</span></li>`).join('')
    : '<li class="muted">No bookings - the room is free.</li>';
}
$('#bookCancel').onclick = () => bookDlg.close();
bookDlg.addEventListener('close', () => { state.bookRoom = null; });
$('#bookForm').onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target; $('#bookError').textContent = '';
  try {
    await api('POST', '/bookings', {
      roomId: state.bookRoom.id, startTime: new Date(f.start.value).toISOString(),
      endTime: new Date(f.end.value).toISOString(), purpose: f.purpose.value,
    });
    toast('Booking requested - waiting for staff approval');
    bookDlg.close();
  } catch (err) {
    $('#bookError').textContent = err.status === 409
      ? `409 Conflict: ${err.message}` + (err.data.conflict ? ` (${fmt(err.data.conflict.startTime)} → ${fmt(err.data.conflict.endTime)})` : '')
      : err.message;
  }
};

/* Room dialog */
const roomDlg = $('#roomDlg');
function openRoom(r) {
  const f = $('#roomForm'); f.reset(); $('#roomError').textContent = '';
  $('#roomDlgTitle').textContent = r ? 'Edit study room' : 'New study room';
  f.id.value = r?.id || '';
  if (r) { f.name.value = r.name; f.building.value = r.building || ''; f.floor.value = r.floor ?? ''; f.capacity.value = r.capacity;
    f.amenities.value = (r.amenities || []).join(', '); f.description.value = r.description || ''; f.isActive.checked = r.isActive; }
  roomDlg.showModal();
}
$('#roomCancel').onclick = () => roomDlg.close();
$('#roomForm').onsubmit = async (e) => {
  e.preventDefault(); const f = e.target;
  const body = { name: f.name.value, building: f.building.value, floor: f.floor.value, capacity: f.capacity.value,
    amenities: f.amenities.value, description: f.description.value, isActive: f.isActive.checked };
  try {
    if (f.id.value) await api('PUT', `/rooms/${f.id.value}`, body); else await api('POST', '/rooms', body);
    roomDlg.close(); toast('Room saved');
  } catch (err) { $('#roomError').textContent = err.message; }
};

/* ---------- Socket.IO (live) ---------- */
function logLine(ev, text) {
  const li = document.createElement('li');
  li.innerHTML = `<span class="t">${new Date().toLocaleTimeString()}</span> <b>${esc(ev)}</b> ${esc(text)}`;
  const ul = $('#eventLog'); ul.prepend(li); while (ul.children.length > 40) ul.lastChild.remove();
}
function connectSocket() {
  state.socket?.close();
  const s = state.socket = io({ auth: { token: state.token } });
  s.on('connect', () => $('#conn').className = 'dot on');
  s.on('disconnect', () => $('#conn').className = 'dot off');
  s.on('connect_error', (e) => { logLine('socket', 'error: ' + e.message); });
  s.on('connected', (d) => logLine('connected', `as ${d.role}`));

  // availability - everyone
  s.on('slot:taken', async (d) => {
    const room = state.rooms.find((r) => r.id === d.roomId);
    logLine('slot:taken', `${room?.name || d.roomId} ${fmt(d.startTime)} → ${fmt(d.endTime)}`);
    toast(`Slot taken: ${room?.name || 'room'} ${fmt(d.startTime)}`);
    if (state.bookRoom?.id === d.roomId) refreshSlots(d);
  });
  s.on('slot:released', (d) => {
    const room = state.rooms.find((r) => r.id === d.roomId);
    logLine('slot:released', `${room?.name || d.roomId} ${fmt(d.startTime)} is free again`);
    if (state.bookRoom?.id === d.roomId) refreshSlots();
  });
  s.on('room:changed', async (d) => {
    logLine('room:changed', `${d.type}: ${d.room.name}`);
    if (['rooms', 'manage', 'bookings'].includes(state.view)) { await loadRooms().catch(() => {}); if (state.view !== 'bookings') render(); }
  });

  // booking changes - only for the owner and staff (enforced server side)
  const onBooking = async (ev, b) => {
    logLine(ev, `${b.roomName} · ${b.status}${isStaff() ? ' · ' + b.userName : ''}`);
    if (ev === 'booking:updated' && !isStaff()) toast(`Your booking for ${b.roomName} is now ${b.status}`);
    if (state.view === 'bookings') { state.flashId = b.id; await loadBookings().catch(() => {}); render(); setTimeout(() => { state.flashId = null; }, 1700); }
  };
  s.on('booking:created', (b) => onBooking('booking:created', b));
  s.on('booking:updated', (b) => onBooking('booking:updated', b));
}

/* ---------- boot ---------- */
(async function boot() {
  if (state.token) {
    try { state.user = (await api('GET', '/auth/me')).user; startApp(); return; } catch { /* fallthrough */ }
  }
  show('#auth', true);
})();
