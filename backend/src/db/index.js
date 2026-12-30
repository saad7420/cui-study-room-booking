const config = require('../config');

module.exports = function createRepo() {
  if (config.mongoUri) return require('./mongo')(config.mongoUri);
  console.warn('[db] MONGO_URI not set -> using IN-MEMORY store (data is lost on restart)');
  return require('./memory')();
};
