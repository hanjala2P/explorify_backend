import crypto from 'crypto';
import { User, Verification } from '@prisma/client';
import status from '../../utils/httpStatus';
import { config } from '../../config';
import { firebaseAdminAuth } from '../../config/firebaseAdmin';
import { MESSAGES } from '../../constants/messages';
import { ApiError } from '../../errors/ApiError';
import { logger } from '../../lib/logger';
import { prisma } from '../../lib/prisma';
import { sendOtpEmail } from '../../utils/sendEmail';

import {
  IAuthResponse,
  IChangePasswordPayload,
  IForgotPasswordPayload,
  IGoogleAuthPayload,
  ILoginPayload,
  IRegisterPayload,
  IResendOtpPayload,
  IResetPasswordPayload,
  ISanitizedUser,
  IVerifyLoginOtpPayload,
  IVerifyOtpPayload,
} from './auth.interface';
import { comparePassword, createToken, generateOtp, hashPassword, verifyToken } from './auth.utils';

const OTP_EXPIRY_MINUTES = 10;

type UserWithVerification = User & {
  verification: Verification | null;
};

const sanitizeUser = (user: UserWithVerification): ISanitizedUser => ({
  id: user.id,
  email: user.email,
  fullName: user.fullName ?? '',
  phone: user.phone,
  role: user.role,
  status: user.status,
  isVerified: user.verification?.status ?? false,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const issueTokens = (user: User): { accessToken: string; refreshToken: string } => {
  const tokenPayload = {
    userId: user.id,
    email: user.email,
    role: user.role,
  };

  const accessToken = createToken(
    tokenPayload,
    config.jwt_access_secret,
    config.jwt_access_expires_in,
  );

  const refreshToken = createToken(
    tokenPayload,
    config.jwt_refresh_secret,
    config.jwt_refresh_expires_in,
  );

  return { accessToken, refreshToken };
};

const assertAccountAccessible = (user: UserWithVerification): void => {
  if (user.isDeleted) {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.ACCOUNT_DELETED);
  }
  if (user.status === 'blocked') {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.ACCOUNT_BLOCKED);
  }
  if (!user.verification?.status) {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.ACCOUNT_NOT_VERIFIED);
  }
};

const registerUser = async (payload: IRegisterPayload): Promise<ISanitizedUser> => {
  const normalizedEmail = payload.email.trim().toLowerCase();

  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (existingUser && !existingUser.isDeleted) {
    throw new ApiError(status.CONFLICT, MESSAGES.AUTH.USER_ALREADY_EXISTS);
  }

  const passwordHash = await hashPassword(payload.password);
  const otp = generateOtp();
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  const createdUser = await prisma.user.create({
    data: {
      fullName: payload.fullName,
      email: normalizedEmail,
      passwordHash,
      phone: payload.phone,
      verification: {
        create: {
          otp,
          expiresAt,
          status: false,
        },
      },
    },
    include: {
      verification: true,
    },
  });

  await sendOtpEmail({
    to: createdUser.email,
    subject: 'Verify your Explorify account',
    heading: 'Verify your email address',
    fullName: createdUser.fullName ?? 'User',
    message:
      'Thank you for creating an Explorify account. Enter the verification code below to activate your account and start booking.',
    otp,
    expiryMinutes: OTP_EXPIRY_MINUTES,
  });

  if (config.isDevelopment) {
    logger.info(`[DEV OTP] Verification code for ${createdUser.email}: ${otp}`);
  }

  return sanitizeUser(createdUser);
};

const verifyOtp = async (payload: IVerifyOtpPayload): Promise<IAuthResponse> => {
  const normalizedEmail = payload.email.trim().toLowerCase();

  const user = await prisma.user.findFirst({
    where: { email: normalizedEmail, isDeleted: false },
    include: { verification: true },
  });

  if (!user) {
    throw new ApiError(status.NOT_FOUND, MESSAGES.AUTH.USER_NOT_FOUND);
  }

  if (user.verification?.status) {
    throw new ApiError(status.BAD_REQUEST, MESSAGES.AUTH.ACCOUNT_ALREADY_VERIFIED);
  }

  if (!user.verification?.otp || user.verification.otp !== payload.otp) {
    throw new ApiError(status.BAD_REQUEST, MESSAGES.AUTH.OTP_INVALID);
  }

  if (!user.verification.expiresAt || user.verification.expiresAt < new Date()) {
    throw new ApiError(status.BAD_REQUEST, MESSAGES.AUTH.OTP_EXPIRED);
  }

  const updatedUser = await prisma.user.update({
    where: { id: user.id },
    data: {
      verification: {
        update: {
          status: true,
          otp: null,
          expiresAt: null,
        },
      },
    },
    include: { verification: true },
  });

  const { accessToken, refreshToken } = issueTokens(updatedUser);

  return {
    accessToken,
    refreshToken,
    user: sanitizeUser(updatedUser),
  };
};

const resendOtp = async (payload: IResendOtpPayload): Promise<null> => {
  const normalizedEmail = payload.email.trim().toLowerCase();

  const user = await prisma.user.findFirst({
    where: { email: normalizedEmail, isDeleted: false },
    include: { verification: true },
  });

  if (!user) {
    throw new ApiError(status.NOT_FOUND, MESSAGES.AUTH.USER_NOT_FOUND);
  }

  if (user.verification?.status) {
    throw new ApiError(status.BAD_REQUEST, MESSAGES.AUTH.ACCOUNT_ALREADY_VERIFIED);
  }

  const otp = generateOtp();
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  await prisma.verification.upsert({
    where: { userId: user.id },
    update: { otp, expiresAt },
    create: {
      userId: user.id,
      otp,
      expiresAt,
      status: false,
    },
  });

  await sendOtpEmail({
    to: user.email,
    subject: 'Your new Explorify verification code',
    heading: 'Verify your email address',
    fullName: user.fullName ?? 'User',
    message:
      'Here is your new verification code for Explorify. Enter this code to complete your account verification.',
    otp,
    expiryMinutes: OTP_EXPIRY_MINUTES,
  });

  if (config.isDevelopment) {
    logger.info(`[DEV OTP] Resent verification code for ${user.email}: ${otp}`);
  }

  return null;
};

const loginUser = async (payload: ILoginPayload): Promise<IAuthResponse> => {
  const normalizedEmail = payload.email.trim().toLowerCase();

  const user = await prisma.user.findFirst({
    where: { email: normalizedEmail, isDeleted: false },
    include: { verification: true },
  });

  if (!user) {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.INVALID_CREDENTIALS);
  }

  const isPasswordValid = await comparePassword(payload.password, user.passwordHash);
  if (!isPasswordValid) {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.INVALID_CREDENTIALS);
  }

  if (!user.verification?.otp || user.verification.otp !== payload.otp) {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.OTP_INVALID);
  }

  if (!user.verification.expiresAt || user.verification.expiresAt < new Date()) {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.OTP_EXPIRED);
  }

  assertAccountAccessible(user);

  const { accessToken, refreshToken } = issueTokens(user);

  return {
    accessToken,
    refreshToken,
    user: sanitizeUser(user),
  };
};

// Step 1 - Login with email+password, send OTP without clearing existing verified status
const login = async (
  payload: ILoginPayload,
): Promise<{ email: string; otpRequired: true; message: string }> => {
  const normalizedEmail = payload.email.trim().toLowerCase();

  const user = await prisma.user.findFirst({
    where: { email: normalizedEmail, isDeleted: false },
    include: { verification: true },
  });

  if (!user) {
    throw new ApiError(status.NOT_FOUND, MESSAGES.AUTH.USER_NOT_FOUND);
  }

  if (user.status === 'blocked') {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.ACCOUNT_BLOCKED);
  }

  const isPasswordValid = await comparePassword(payload.password, user.passwordHash);
  if (!isPasswordValid) {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.INVALID_CREDENTIALS);
  }

  const otp = generateOtp();
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  await prisma.verification.upsert({
    where: { userId: user.id },
    update: {
      otp,
      expiresAt,
    },
    create: {
      userId: user.id,
      otp,
      expiresAt,
      status: false,
    },
  });

  await sendOtpEmail({
    to: user.email,
    subject: 'Explorify Login OTP',
    heading: 'Login Verification Code',
    fullName: user.fullName ?? 'User',
    message: `Your login verification code is: ${otp}. This code will expire in ${OTP_EXPIRY_MINUTES} minutes.`,
    otp,
    expiryMinutes: OTP_EXPIRY_MINUTES,
  });

  if (config.isDevelopment) {
    logger.info(`[DEV OTP] Login OTP for ${user.email}: ${otp}`);
  }

  return { email: user.email, otpRequired: true, message: 'OTP sent to your email' };
};

// Step 2 - Verify OTP and issue tokens
const verifyLoginOtp = async (payload: IVerifyLoginOtpPayload): Promise<IAuthResponse> => {
  const normalizedEmail = payload.email.trim().toLowerCase();

  const user = await prisma.user.findFirst({
    where: { email: normalizedEmail, isDeleted: false },
    include: { verification: true },
  });

  if (!user) {
    throw new ApiError(status.NOT_FOUND, MESSAGES.AUTH.USER_NOT_FOUND);
  }

  if (user.isDeleted) {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.ACCOUNT_DELETED);
  }

  if (user.status === 'blocked') {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.ACCOUNT_BLOCKED);
  }

  if (!user.verification?.otp || user.verification.otp !== payload.otp) {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.OTP_INVALID);
  }

  if (!user.verification.expiresAt || user.verification.expiresAt < new Date()) {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.OTP_EXPIRED);
  }

  const updatedUser = await prisma.user.update({
    where: { id: user.id },
    data: {
      verification: {
        update: {
          status: true,
          otp: null,
          expiresAt: null,
        },
      },
    },
    include: { verification: true },
  });

  assertAccountAccessible(updatedUser);

  const { accessToken, refreshToken } = issueTokens(updatedUser);

  return {
    accessToken,
    refreshToken,
    user: sanitizeUser(updatedUser),
  };
};

const googleLogin = async (payload: IGoogleAuthPayload): Promise<IAuthResponse> => {
  let decoded;
  try {
    decoded = await firebaseAdminAuth.verifyIdToken(payload.idToken);
  } catch {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.TOKEN_INVALID);
  }

  const normalizedEmail = (decoded.email || payload.email || '').trim().toLowerCase();
  if (!normalizedEmail) {
    throw new ApiError(status.BAD_REQUEST, 'Google account email is missing');
  }

  const resolvedName = (decoded.name || payload.fullName || normalizedEmail.split('@')[0]).trim();

  let user = await prisma.user.findFirst({
    where: { email: normalizedEmail, isDeleted: false },
    include: { verification: true },
  });

  if (user?.status === 'blocked') {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.ACCOUNT_BLOCKED);
  }

  if (!user) {
    const randomPassword = crypto.randomBytes(32).toString('hex');
    const passwordHash = await hashPassword(randomPassword);

    user = await prisma.user.create({
      data: {
        fullName: resolvedName,
        email: normalizedEmail,
        passwordHash,
        verification: {
          create: {
            status: true,
            otp: null,
            expiresAt: null,
          },
        },
      },
      include: { verification: true },
    });
  } else if (!user.verification?.status) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: {
        fullName: user.fullName || resolvedName,
        verification: {
          upsert: {
            update: { status: true, otp: null, expiresAt: null },
            create: { status: true, otp: null, expiresAt: null },
          },
        },
      },
      include: { verification: true },
    });
  }

  const { accessToken, refreshToken } = issueTokens(user);

  return {
    accessToken,
    refreshToken,
    user: sanitizeUser(user),
  };
};

const refreshAccessToken = async (
  refreshToken: string | undefined,
): Promise<{ accessToken: string }> => {
  if (!refreshToken) {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.UNAUTHORIZED);
  }

  let decoded;
  try {
    decoded = verifyToken(refreshToken, config.jwt_refresh_secret);
  } catch {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.TOKEN_INVALID);
  }

  const user = await prisma.user.findFirst({
    where: { id: decoded.userId, isDeleted: false },
    include: { verification: true },
  });

  if (!user) {
    throw new ApiError(status.NOT_FOUND, MESSAGES.AUTH.USER_NOT_FOUND);
  }

  assertAccountAccessible(user);

  const accessToken = createToken(
    { userId: user.id, email: user.email, role: user.role },
    config.jwt_access_secret,
    config.jwt_access_expires_in,
  );

  return { accessToken };
};

const forgotPassword = async (payload: IForgotPasswordPayload): Promise<null> => {
  const normalizedEmail = payload.email.trim().toLowerCase();

  const user = await prisma.user.findFirst({
    where: { email: normalizedEmail, isDeleted: false },
  });

  if (!user) {
    throw new ApiError(status.NOT_FOUND, MESSAGES.AUTH.USER_NOT_FOUND);
  }

  if (user.status === 'blocked') {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.ACCOUNT_BLOCKED);
  }

  const otp = generateOtp();
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  await prisma.verification.upsert({
    where: { userId: user.id },
    update: { otp, expiresAt },
    create: {
      userId: user.id,
      otp,
      expiresAt,
      status: false,
    },
  });

  await sendOtpEmail({
    to: user.email,
    subject: 'Reset your Explorify password',
    heading: 'Reset your password',
    fullName: user.fullName ?? 'User',
    message:
      'We received a request to reset your Explorify account password. Use the verification code below to proceed.',
    otp,
    expiryMinutes: OTP_EXPIRY_MINUTES,
  });

  if (config.isDevelopment) {
    logger.info(`[DEV OTP] Password reset code for ${user.email}: ${otp}`);
  }

  return null;
};

const verifyResetOtp = async (payload: IVerifyOtpPayload): Promise<null> => {
  const normalizedEmail = payload.email.trim().toLowerCase();

  const user = await prisma.user.findFirst({
    where: { email: normalizedEmail, isDeleted: false },
    include: { verification: true },
  });

  if (!user) {
    throw new ApiError(status.NOT_FOUND, MESSAGES.AUTH.USER_NOT_FOUND);
  }

  if (!user.verification?.otp || user.verification.otp !== payload.otp) {
    throw new ApiError(status.BAD_REQUEST, MESSAGES.AUTH.OTP_INVALID);
  }

  if (!user.verification.expiresAt || user.verification.expiresAt < new Date()) {
    throw new ApiError(status.BAD_REQUEST, MESSAGES.AUTH.OTP_EXPIRED);
  }

  return null;
};

const resetPassword = async (payload: IResetPasswordPayload): Promise<null> => {
  const normalizedEmail = payload.email.trim().toLowerCase();

  const user = await prisma.user.findFirst({
    where: { email: normalizedEmail, isDeleted: false },
    include: { verification: true },
  });

  if (!user) {
    throw new ApiError(status.NOT_FOUND, MESSAGES.AUTH.USER_NOT_FOUND);
  }

  if (!user.verification?.otp || user.verification.otp !== payload.otp) {
    throw new ApiError(status.BAD_REQUEST, MESSAGES.AUTH.OTP_INVALID);
  }

  if (!user.verification.expiresAt || user.verification.expiresAt < new Date()) {
    throw new ApiError(status.BAD_REQUEST, MESSAGES.AUTH.OTP_EXPIRED);
  }

  const passwordHash = await hashPassword(payload.newPassword);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash,
      passwordChangedAt: new Date(),
      needsPasswordChange: false,
      verification: {
        update: {
          otp: null,
          expiresAt: null,
        },
      },
    },
  });

  return null;
};

const changePassword = async (userId: string, payload: IChangePasswordPayload): Promise<null> => {
  const user = await prisma.user.findFirst({
    where: { id: userId, isDeleted: false },
  });

  if (!user) {
    throw new ApiError(status.NOT_FOUND, MESSAGES.AUTH.USER_NOT_FOUND);
  }

  const isOldPasswordValid = await comparePassword(payload.oldPassword, user.passwordHash);
  if (!isOldPasswordValid) {
    throw new ApiError(status.BAD_REQUEST, MESSAGES.AUTH.INCORRECT_OLD_PASSWORD);
  }

  const passwordHash = await hashPassword(payload.newPassword);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash,
      passwordChangedAt: new Date(),
      needsPasswordChange: false,
    },
  });

  return null;
};

const getMe = async (userId: string): Promise<ISanitizedUser> => {
  const user = await prisma.user.findFirst({
    where: { id: userId, isDeleted: false },
    include: { verification: true },
  });

  if (!user) {
    throw new ApiError(status.NOT_FOUND, MESSAGES.AUTH.USER_NOT_FOUND);
  }

  return sanitizeUser(user);
};

export const AuthService = {
  registerUser,
  verifyOtp,
  resendOtp,
  loginUser,
  login,
  verifyLoginOtp,
  googleLogin,
  refreshAccessToken,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
  changePassword,
  getMe,
};
