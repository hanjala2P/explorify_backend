import path from 'path';
import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import { config } from '../config';

const { combine, timestamp, printf, colorize, errors, json } = winston.format;

const devFormat = combine(
  colorize({ all: true }),
  timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  errors({ stack: true }),
  printf(({ level, message, timestamp: ts, stack }) => {
    const logMessage = stack ? `${message}\n${stack}` : message;
    return `[${ts}] ${level}: ${logMessage}`;
  }),
);

const prodFormat = combine(timestamp(), errors({ stack: true }), json());

const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

const transports: winston.transport[] = [
  new winston.transports.Console({
    format: config.isProduction ? prodFormat : devFormat,
  }),
];

if (!isServerless) {
  const logsDir = path.join(process.cwd(), 'logs');

  transports.push(
    new DailyRotateFile({
      dirname: logsDir,
      filename: 'error-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      level: 'error',
      maxSize: '20m',
      maxFiles: '14d',
      format: prodFormat,
    }),
    new DailyRotateFile({
      dirname: logsDir,
      filename: 'combined-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '14d',
      format: prodFormat,
    }),
  );
}

export const logger = winston.createLogger({
  level: config.isProduction ? 'info' : config.log_level,
  defaultMeta: { service: 'explorify-backend' },
  transports,
  exitOnError: false,
});

export const morganStream = {
  write: (message: string): void => {
    logger.http(message.trim());
  },
};
