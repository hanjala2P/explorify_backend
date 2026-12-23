import { UserRole, UserStatus } from '@prisma/client';

export interface IRegisterPayload {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
}

export interface ILoginPayload {
  email: string;
  password: string;
  otp?: string;
}

export interface ILoginOtpPayload {
  email: string;
  otp: string;
  password: string;
}

export interface IVerifyLoginOtpPayload {
  email: string;
  otp: string;
}

export interface IVerifyOtpPayload {
  email: string;
  otp: string;
}

export interface IResendOtpPayload {
  email: string;
}

export interface IForgotPasswordPayload {
  email: string;
}

export interface IResetPasswordPayload {
  email: string;
  otp: string;
  newPassword: string;
  confirmPassword: string;
}

export interface IChangePasswordPayload {
  oldPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface IGoogleAuthPayload {
  idToken: string;
  email?: string;
  fullName?: string;
  avatar?: string;
}

export interface ISanitizedUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
  isVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAuthResponse {
  accessToken: string;
  refreshToken: string;
  user: ISanitizedUser;
}
