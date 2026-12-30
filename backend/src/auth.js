const jwt = require('jsonwebtoken');
const config = require('./config');
const { HttpError } = require('./errors');

const sign = (user) => jwt.sign(
  { sub: user.id, role: user.role, name: user.name },
  config.jwtSecret,
  { expiresIn: config.jwtExpiresIn },
);

const verify = (token) => {
  const p = jwt.verify(token, config.jwtSecret);
  return { id: p.sub, role: p.role, name: p.name };
};

// Authentication: who are you? (JWT bearer token)
function authenticate(req, _res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) throw new HttpError(401, 'UNAUTHENTICATED', 'Missing bearer token');
  try {
    req.user = verify(token);
  } catch {
    throw new HttpError(401, 'INVALID_TOKEN', 'Invalid or expired token');
  }
  next();
}

// Authorization (RBAC): are you allowed? staff + admin share staff powers.
const requireRole = (...roles) => (req, _res, next) => {
  if (!roles.includes(req.user.role)) {
    throw new HttpError(403, 'FORBIDDEN', `Role '${req.user.role}' cannot perform this action`);
  }
  next();
};

const isStaff = (user) => user.role === 'staff' || user.role === 'admin';

module.exports = { sign, verify, authenticate, requireRole, isStaff };
