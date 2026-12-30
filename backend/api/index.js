// Vercel serverless entry for the Express API (optional deployment target).
// Locally use `npm start` (server.js) instead.
// NOTE: set MONGO_URI (e.g. MongoDB Atlas) and JWT_SECRET in Vercel so data and
// tokens are shared between serverless instances; without MONGO_URI every cold
// start gets a fresh in-memory store (fine for a demo, not for real use).
const config = require('../src/config');
const createRepo = require('../src/db');
const Cache = require('../src/cache');
const createApp = require('../src/app');
const seed = require('../src/seed');

let ready;
function init() {
  if (!ready) {
    ready = (async () => {
      const repo = createRepo();
      await repo.connect();
      const cache = await new Cache(config.redisUrl, config.cacheTtl).init();
      if (config.seedDemo) await seed(repo);
      return createApp({ repo, cache }).app;
    })();
  }
  return ready;
}

module.exports = async (req, res) => (await init())(req, res);
