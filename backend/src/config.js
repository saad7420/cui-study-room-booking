require('dotenv').config();

module.exports = {
  port: Number(process.env.PORT || 4000),
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  mongoUri: process.env.MONGO_URI || '',
  redisUrl: process.env.REDIS_URL || '',
  cacheTtl: Number(process.env.CACHE_TTL_SECONDS || 60),
  maxBookingMinutes: Number(process.env.MAX_BOOKING_MINUTES || 240),
  seedDemo: (process.env.SEED_DEMO_DATA || 'true') === 'true',
};
