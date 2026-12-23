import { Request, Response } from 'express';
import status from '../../utils/httpStatus';
import { config } from '../../config';
import { MESSAGES } from '../../constants/messages';
import { ApiError } from '../../errors/ApiError';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { AuthService } from './auth.service';

const setRefreshTokenCookie = (res: Response, refreshToken: string): void => {
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: config.isProduction ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
};

const register = catchAsync(async (req: Request, res: Response) => {
  const user = await AuthService.registerUser(req.body);

  sendResponse(res, {
    success: true,
    statusCode: status.CREATED,
    message: MESSAGES.AUTH.REGISTER_SUCCESS,
    data: user,
  });
});

const verifyOtp = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.verifyOtp(req.body);
  setRefreshTokenCookie(res, result.refreshToken);

  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.AUTH.OTP_VERIFIED,
    data: {
      accessToken: result.accessToken,
      user: result.user,
    },
  });
});

const resendOtp = catchAsync(async (req: Request, res: Response) => {
  await AuthService.resendOtp(req.body);

  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.AUTH.OTP_SENT,
    data: null,
  });
});

const login = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.login(req.body);
  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.AUTH.OTP_SENT,
    data: {
      email: result.email,
      otpRequired: result.otpRequired,
      message: result.message,
    },
  });
});

const verifyLoginOtp = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.verifyLoginOtp(req.body);
  setRefreshTokenCookie(res, result.refreshToken);

  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.AUTH.LOGIN_SUCCESS,
    data: {
      accessToken: result.accessToken,
      user: result.user,
    },
  });
});

const googleLogin = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.googleLogin(req.body);
  setRefreshTokenCookie(res, result.refreshToken);

  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.AUTH.LOGIN_SUCCESS,
    data: {
      accessToken: result.accessToken,
      user: result.user,
    },
  });
});

const refreshToken = catchAsync(async (req: Request, res: Response) => {
  const token = (req.cookies?.refreshToken as string | undefined) ?? req.body?.refreshToken;
  const result = await AuthService.refreshAccessToken(token);

  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.AUTH.TOKEN_REFRESHED,
    data: result,
  });
});

const forgotPassword = catchAsync(async (req: Request, res: Response) => {
  await AuthService.forgotPassword(req.body);

  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.AUTH.PASSWORD_RESET_SENT,
    data: null,
  });
});

const verifyResetOtp = catchAsync(async (req: Request, res: Response) => {
  await AuthService.verifyResetOtp(req.body);

  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.AUTH.RESET_OTP_VERIFIED,
    data: null,
  });
});

const resetPassword = catchAsync(async (req: Request, res: Response) => {
  await AuthService.resetPassword(req.body);

  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.AUTH.PASSWORD_RESET_SUCCESS,
    data: null,
  });
});

const changePassword = catchAsync(async (req: Request, res: Response) => {
  if (!req.user?.userId) {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.UNAUTHORIZED);
  }

  await AuthService.changePassword(req.user.userId, req.body);

  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.AUTH.PASSWORD_CHANGE_SUCCESS,
    data: null,
  });
});

const logout = catchAsync(async (_req: Request, res: Response) => {
  res.clearCookie('refreshToken', {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: config.isProduction ? 'none' : 'lax',
  });

  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.AUTH.LOGOUT_SUCCESS,
    data: null,
  });
});

const getMe = catchAsync(async (req: Request, res: Response) => {
  if (!req.user?.userId) {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.UNAUTHORIZED);
  }

  const user = await AuthService.getMe(req.user.userId);

  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.AUTH.PROFILE_FETCHED,
    data: user,
  });
});

export const AuthController = {
  register,
  verifyOtp,
  resendOtp,
  login,
  verifyLoginOtp,
  googleLogin,
  refreshToken,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
  changePassword,
  logout,
  getMe,
};
