const express = require('express');
const bcrypt = require('bcryptjs');
const { HttpError } = require('../errors');
const { sign, authenticate, requireRole } = require('../auth');

module.exports = ({ repo }) => {
  const r = express.Router();
  const pub = (u) => ({ id: u.id, name: u.name, username: u.username, email: u.email, role: u.role, registrationNo: u.registrationNo });

  // Self-registration always creates a STUDENT. Staff/admin are promoted by an admin.
  r.post('/auth/register', async (req, res) => {
    const { name, email, password, registrationNo } = req.body || {};
    if (!name || !email || !password) throw new HttpError(400, 'VALIDATION', 'name, email and password are required');
    if (String(password).length < 6) throw new HttpError(400, 'VALIDATION', 'password must be at least 6 characters');
    const mail = String(email).toLowerCase().trim();
    if (await repo.users.findByEmail(mail)) throw new HttpError(409, 'EMAIL_TAKEN', 'Email already registered');
    const user = await repo.users.create({
      name: String(name).trim(), email: mail, role: 'student', registrationNo,
      passwordHash: await bcrypt.hash(String(password), 10),
    });
    res.status(201).json({ user: pub(user), token: sign(user) });
  });

  r.post('/auth/login', async (req, res) => {
    // Lab Final contract: body { username, password } -> { accessToken, user }.
    // `email` is still accepted so the midterm client keeps working.
    const { username, email, password } = req.body || {};
    const login = String(username || email || '').toLowerCase().trim();
    const user = login && await repo.users.findByLogin(login);
    if (!user || !(await bcrypt.compare(String(password || ''), user.passwordHash))) {
      throw new HttpError(401, 'BAD_CREDENTIALS', 'Wrong username or password');
    }
    const accessToken = sign(user);
    res.json({ accessToken, token: accessToken, user: pub(user) });
  });

  r.get('/auth/me', authenticate, async (req, res) => {
    const user = await repo.users.findById(req.user.id);
    if (!user) throw new HttpError(401, 'INVALID_TOKEN', 'User no longer exists');
    res.json({ user: pub(user) });
  });

  // Admin only: user management
  r.get('/users', authenticate, requireRole('admin'), async (_req, res) => {
    res.json({ users: (await repo.users.list()).map(pub) });
  });

  r.patch('/users/:id/role', authenticate, requireRole('admin'), async (req, res) => {
    const { role } = req.body || {};
    if (!['student', 'staff', 'admin'].includes(role)) throw new HttpError(400, 'VALIDATION', 'role must be student, staff or admin');
    const u = await repo.users.setRole(req.params.id, role);
    if (!u) throw new HttpError(404, 'NOT_FOUND', 'User not found');
    res.json({ user: pub(u) });
  });

  return r;
};
