import { config } from '../../config';
import { prisma } from '../../lib/prisma';
import { IHealthStatus } from './health.interface';

const getHealthStatus = (): IHealthStatus => {
  return {
    status: 'UP',
    uptime: Number(process.uptime().toFixed(2)),
    timestamp: new Date().toISOString(),
    environment: config.env,
  };
};

const getReadinessStatus = async (): Promise<IHealthStatus> => {
  let dbStatus: 'CONNECTED' | 'DISCONNECTED' = 'CONNECTED';

  try {
    await prisma.$runCommandRaw({ ping: 1 });
  } catch {
    dbStatus = 'DISCONNECTED';
  }

  return {
    status: dbStatus === 'CONNECTED' ? 'UP' : 'DEGRADED',
    uptime: Number(process.uptime().toFixed(2)),
    timestamp: new Date().toISOString(),
    environment: config.env,
    database: dbStatus,
  };
};

export const HealthService = {
  getHealthStatus,
  getReadinessStatus,
};
