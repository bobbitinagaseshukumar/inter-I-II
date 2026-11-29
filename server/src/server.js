import app from './app.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';
import { db } from './database/index.js';

const server = app.listen(env.PORT, async () => {
  logger.info(`====================================================`);
  logger.info(`  College Management & Student Portal Backend API   `);
  logger.info(`  Environment : ${env.NODE_ENV}`);
  logger.info(`  Server Port : ${env.PORT}`);
  logger.info(`  API Health  : http://localhost:${env.PORT}${env.API_PREFIX}/health`);
  logger.info(`====================================================`);

  const dbStatus = await db.checkHealth();
  if (dbStatus.connected) {
    logger.info(`Database Status : CONNECTED (${dbStatus.message})`);
  } else {
    logger.warn(`Database Status : DISCONNECTED (${dbStatus.message})`);
  }
});

// Graceful shutdown handling
const handleGracefulShutdown = (signal) => {
  logger.info(`Received ${signal}. Starting graceful server shutdown...`);
  server.close(async () => {
    logger.info('HTTP server closed successfully.');
    if (db.pool) {
      await db.pool.end();
      logger.info('PostgreSQL pool connection terminated.');
    }
    process.exit(0);
  });

  // Force exit after 10 seconds if hanging
  setTimeout(() => {
    logger.error('Forced shutdown due to timeout.');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => handleGracefulShutdown('SIGTERM'));
process.on('SIGINT', () => handleGracefulShutdown('SIGINT'));
