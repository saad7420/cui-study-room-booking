const config = require('./src/config');
const createRepo = require('./src/db');
const Cache = require('./src/cache');
const createApp = require('./src/app');
const seed = require('./src/seed');

(async () => {
  const repo = createRepo();
  await repo.connect();
  console.log(`[db] connected (${repo.kind})`);
  const cache = await new Cache(config.redisUrl, config.cacheTtl).init();
  if (config.seedDemo) await seed(repo);

  const { server } = createApp({ repo, cache });
  server.listen(config.port, () => {
    console.log(`CUI Booking Service running on http://localhost:${config.port}  [db=${repo.kind}, cache=${cache.kind}]`);
  });
})().catch((e) => { console.error('Startup failed:', e.message); process.exit(1); });
