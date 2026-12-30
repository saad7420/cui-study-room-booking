const path = require('path');
const http = require('http');
const express = require('express');
const cors = require('cors');
const createRealtime = require('./realtime');

function createApp({ repo, cache }) {
  const app = express();
  const server = http.createServer(app);
  const realtime = createRealtime(server, { redis: cache.redis });
  const deps = { repo, cache, realtime };

  app.use(cors());
  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get(['/api/v1/health', '/health'], (_req, res) => res.json({
    status: 'ok', db: repo.kind, cache: cache.kind, cacheStats: cache.stats,
  }));
  app.use('/api/v1', require('./routes/auth')(deps));
  app.use('/api/v1', require('./routes/resources')(deps)); // public, must come before the authenticated routers
  app.use('/api/v1', require('./routes/rooms')(deps));
  app.use('/api/v1', require('./routes/bookings')(deps));

  app.use('/api', (_req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Unknown endpoint' } }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: { code: 'BAD_JSON', message: 'Malformed JSON body' } });
    }
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ error: { code: err.code || 'SERVER_ERROR', message: status >= 500 ? 'Internal server error' : err.message, ...err.extra } });
  });

  return { app, server, realtime };
}

module.exports = createApp;
