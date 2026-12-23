import dns from 'node:dns';
import { Server } from 'http';
import app from './app';
import { config } from './app/config';
import { logger } from './app/lib/logger';
import { prisma } from './app/lib/prisma';

if (process.env.ENABLE_PUBLIC_DNS_OVERRIDE === 'true') {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
}

let server: Server;

async function bootstrap(): Promise<void> {
  try {
    await prisma.$connect();
    logger.info('Connected to MongoDB database via Prisma');

    if (!process.env.VERCEL) {
      server = app.listen(config.port, () => {
        const baseUrl = `http://localhost:${config.port}`;
        logger.info('Server started successfully', {
          environment: config.env,
          serverUrl: baseUrl,
          apiBaseUrl: `${baseUrl}/api/v1`,
          healthCheck: `${baseUrl}/api/v1/health`,
        });
      });
    }
  } catch (error) {
    logger.error('Failed to start server:', error);
    await prisma.$disconnect();
    if (!process.env.VERCEL) {
      process.exit(1);
    }
  }
}

async function gracefulShutdown(signal: string): Promise<void> {
  logger.info(`${signal} received. Starting graceful shutdown...`);

  if (server) {
    server.close(async () => {
      logger.info('HTTP server closed');
      await prisma.$disconnect();
      logger.info('Prisma client disconnected');
      process.exit(0);
    });
  } else {
    await prisma.$disconnect();
    process.exit(0);
  }
}

if (!process.env.VERCEL) {
  process.on('SIGTERM', () => {
    void gracefulShutdown('SIGTERM');
  });

  process.on('SIGINT', () => {
    void gracefulShutdown('SIGINT');
  });

  process.on('unhandledRejection', (reason: unknown) => {
    logger.error('Unhandled Rejection detected:', reason);
    if (server) {
      server.close(async () => {
        await prisma.$disconnect();
        process.exit(1);
      });
    } else {
      process.exit(1);
    }
  });

  process.on('uncaughtException', (error: Error) => {
    logger.error('Uncaught Exception detected:', error);
    process.exit(1);
  });
}

void bootstrap();

export default app;
