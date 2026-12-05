import app from './app.js';
import { env, validateEnv } from './config/env.js';
import { appConfig } from './config/appConfig.js';
import { logger } from './utils/logger.js';
import { db } from './database/index.js';
import { ScheduledJobService } from './services/notifications/notificationAutomation.service.js';
import { HomepageUpdateSchedulingService } from './services/homepageUpdates.service.js';

// 1. Validate environment configuration
const envValidation = validateEnv();
if (!envValidation.isValid) {
  logger.error('CRITICAL: Environment validation failed with errors:', { errors: envValidation.errors });
  if (env.isProduction) {
    process.exit(1);
  }
}
if (envValidation.warnings.length > 0) {
  logger.warn('Environment configuration warnings:', { warnings: envValidation.warnings });
}

// 2. Start Express HTTP Server
const server = app.listen(env.PORT, async () => {
  logger.info('====================================================');
  logger.info(`  ${appConfig.displayName || 'College Management System API'}`);
  logger.info(`  Environment    : ${env.NODE_ENV}`);
  logger.info(`  Server Port    : ${env.PORT}`);
  logger.info(`  API Version    : ${env.API_VERSION}`);
  logger.info(`  Health Check   : http://localhost:${env.PORT}${env.API_PREFIX}/health`);
  logger.info(`  Allowed Origins: ${env.ALLOWED_ORIGINS.join(', ')}`);
  logger.info('====================================================');

  const dbStatus = await db.checkHealth();
  if (dbStatus.connected) {
    logger.info(`Database Status : CONNECTED (${dbStatus.message}) [Latency: ${dbStatus.latencyMs}ms]`);
  } else {
    logger.warn(`Database Status : DISCONNECTED (${dbStatus.message})`);
  }
});

// Durable non-blocking notification & automation background runner
let notificationSchedulerTimer = null;
if (!env.isTest) {
  notificationSchedulerTimer = setInterval(async () => {
    if (isShuttingDown) return;
    try {
      await ScheduledJobService.runDueJobs({ workerId: `server-${process.pid}` });
    } catch (schedErr) {
      logger.warn('Notification background scheduler tick warning:', { error: schedErr.message });
    }
  }, 60000);
  notificationSchedulerTimer.unref?.();
}

// 3. Handle server startup / listener errors
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    logger.error(`Port ${env.PORT} is already in use. Terminating startup.`);
  } else {
    logger.error('Unexpected HTTP server startup error:', { error: error.message });
  }
  process.exit(1);
});

// 4. Graceful Shutdown Coordinator
let isShuttingDown = false;

const gracefulShutdown = (signal) => {
  if (isShuttingDown) {
    logger.warn(`Shutdown already in progress. Ignoring duplicate ${signal} signal.`);
    return;
  }
  isShuttingDown = true;
  if (notificationSchedulerTimer) {
    clearInterval(notificationSchedulerTimer);
    notificationSchedulerTimer = null;
  }
  HomepageUpdateSchedulingService.stopScheduler();

  logger.info(`Received ${signal}. Initiating graceful server termination...`);

  // Force termination if hanging after 10 seconds
  const forceTimer = setTimeout(() => {
    logger.error('Graceful shutdown timeout exceeded (10s). Forcing process exit.');
    process.exit(1);
  }, 10000);

  // Stop accepting new connections and drain existing ones
  server.close(async (err) => {
    if (err) {
      logger.error('Error occurred while closing HTTP server:', { error: err.message });
    } else {
      logger.info('HTTP server closed. In-flight requests drained.');
    }

    try {
      await db.closePool();
    } catch (dbErr) {
      logger.error('Error closing database pool:', { error: dbErr.message });
    }

    clearTimeout(forceTimer);
    logger.info('Graceful shutdown completed cleanly.');
    process.exit(0);
  });
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Uncaught exceptions & unhandled promise rejections
process.on('uncaughtException', (err) => {
  logger.error('CRITICAL UNCAUGHT EXCEPTION:', { error: err.message, stack: err.stack });
  gracefulShutdown('uncaughtException');
});

process.on('unhandledRejection', (reason) => {
  logger.error('CRITICAL UNHANDLED PROMISE REJECTION:', { reason });
  // Note: Unhandled rejections are logged but can trigger graceful exit in production
});

export default server;
