import ejs from 'ejs';
import status from './httpStatus';
import nodemailer from 'nodemailer';
import path from 'path';
import { config } from '../config';
import { MESSAGES } from '../constants/messages';
import { ApiError } from '../errors/ApiError';
import { logger } from '../lib/logger';

export interface IOtpEmailPayload {
  to: string;
  subject: string;
  heading: string;
  fullName: string;
  message: string;
  otp: string;
  expiryMinutes: number;
}

const createTransporter = () => {
  return nodemailer.createTransport({
    host: config.smtp_host,
    port: config.smtp_port,
    secure: config.smtp_port === 465,
    auth: {
      user: config.smtp_user,
      pass: config.smtp_pass,
    },
  });
};

export const sendOtpEmail = async (payload: IOtpEmailPayload): Promise<void> => {
  const templatePath = path.join(process.cwd(), 'src', 'app', 'templates', 'otpEmail.ejs');

  const html = await ejs.renderFile(templatePath, {
    subject: payload.subject,
    heading: payload.heading,
    fullName: payload.fullName,
    message: payload.message,
    otp: payload.otp,
    expiryMinutes: payload.expiryMinutes,
    year: new Date().getFullYear(),
  });

  if (!config.smtp_host || !config.smtp_user || !config.smtp_pass) {
    if (config.isProduction) {
      logger.error('SMTP configuration is missing in production environment');
      throw new ApiError(status.INTERNAL_SERVER_ERROR, MESSAGES.AUTH.EMAIL_SEND_FAILED);
    }

    logger.warn(
      `[DEV EMAIL SKIPPED] SMTP credentials not configured. Intended recipient: ${payload.to} | OTP: ${payload.otp}`,
    );
    return;
  }

  try {
    const transporter = createTransporter();
    const info = await transporter.sendMail({
      from: config.smtp_from,
      to: payload.to,
      subject: payload.subject,
      html,
    });

    logger.info(`OTP email sent to ${payload.to} (messageId: ${info.messageId})`);
  } catch (error) {
    logger.error(`Failed to send OTP email to ${payload.to}:`, error);
    throw new ApiError(status.INTERNAL_SERVER_ERROR, MESSAGES.AUTH.EMAIL_SEND_FAILED);
  }
};
