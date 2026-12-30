// Redis cache (cache-aside) with an in-process fallback when Redis is not
// configured/reachable. Also provides a per-key lock used to make the
// "check overlap -> insert booking" step atomic.
const Redis = require('ioredis');
const crypto = require('crypto');

class Cache {
  constructor(redisUrl, defaultTtl) {
    this.redisUrl = redisUrl;
    this.ttl = defaultTtl;
    this.redis = null;
    this.kind = 'memory';
    this.mem = new Map(); // key -> { v, exp }
    this.chains = new Map(); // in-process lock chains
    this.stats = { hits: 0, misses: 0 };
  }

  async init() {
    if (!this.redisUrl) {
      console.warn('[cache] REDIS_URL not set -> using IN-PROCESS cache');
      return this;
    }
    const client = new Redis(this.redisUrl, {
      lazyConnect: true, maxRetriesPerRequest: 2, retryStrategy: () => null, enableOfflineQueue: false,
    });
    client.on('error', () => {});
    try {
      await client.connect();
      await client.ping();
      this.redis = client;
      this.kind = 'redis';
      client.on('error', (e) => console.error('[cache] redis error:', e.message));
      console.log('[cache] connected to Redis');
    } catch (e) {
      console.warn(`[cache] Redis unreachable (${e.message}) -> using IN-PROCESS cache`);
      client.disconnect();
    }
    return this;
  }

  async get(key) {
    let raw;
    if (this.redis) raw = await this.redis.get(key);
    else {
      const e = this.mem.get(key);
      if (e && e.exp > Date.now()) raw = e.v;
      else this.mem.delete(key);
    }
    if (raw == null) { this.stats.misses++; return null; }
    this.stats.hits++;
    return JSON.parse(raw);
  }

  async set(key, value, ttl = this.ttl) {
    const raw = JSON.stringify(value);
    if (this.redis) await this.redis.set(key, raw, 'EX', ttl);
    else this.mem.set(key, { v: raw, exp: Date.now() + ttl * 1000 });
  }

  async del(...keys) {
    if (!keys.length) return;
    if (this.redis) await this.redis.del(...keys);
    else keys.forEach((k) => this.mem.delete(k));
  }

  async delByPrefix(prefix) {
    if (this.redis) {
      let cursor = '0';
      do {
        const [next, keys] = await this.redis.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 100);
        cursor = next;
        if (keys.length) await this.redis.del(...keys);
      } while (cursor !== '0');
    } else {
      for (const k of [...this.mem.keys()]) if (k.startsWith(prefix)) this.mem.delete(k);
    }
  }

  // Serialise critical sections per key: in-process queue + Redis SET NX lock
  // so it also works with several server instances.
  async withLock(key, fn) {
    const prev = this.chains.get(key) || Promise.resolve();
    let release;
    const mine = new Promise((r) => { release = r; });
    const tail = prev.then(() => mine);
    this.chains.set(key, tail);
    await prev;
    let token = null;
    try {
      if (this.redis) token = await this._acquire(`lock:${key}`);
      return await fn();
    } finally {
      if (token) await this._release(`lock:${key}`, token);
      release();
      if (this.chains.get(key) === tail) this.chains.delete(key);
    }
  }

  async _acquire(lockKey) {
    const token = crypto.randomUUID();
    for (let i = 0; i < 100; i++) {
      if (await this.redis.set(lockKey, token, 'PX', 5000, 'NX')) return token;
      await new Promise((r) => setTimeout(r, 30));
    }
    throw Object.assign(new Error('Could not acquire booking lock'), { status: 503 });
  }

  async _release(lockKey, token) {
    const lua = 'if redis.call("get",KEYS[1])==ARGV[1] then return redis.call("del",KEYS[1]) else return 0 end';
    await this.redis.eval(lua, 1, lockKey, token);
  }

  async close() { if (this.redis) await this.redis.quit().catch(() => {}); }
}

module.exports = Cache;
