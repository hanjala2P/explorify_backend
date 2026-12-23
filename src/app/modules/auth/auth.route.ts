import { Router } from 'express';
import auth from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { AuthController } from './auth.controller';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  googleAuthSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  resendOtpSchema,
  resetPasswordSchema,
  verifyLoginOtpSchema,
  verifyOtpSchema,
} from './auth.validation';

const router = Router();

router.post('/register', validateRequest(registerSchema), AuthController.register);
router.post('/verify-otp', validateRequest(verifyOtpSchema), AuthController.verifyOtp);
router.post('/resend-otp', validateRequest(resendOtpSchema), AuthController.resendOtp);
router.post('/login', validateRequest(loginSchema), AuthController.login);
router.post('/verify-login-otp', validateRequest(verifyLoginOtpSchema), AuthController.verifyLoginOtp);
router.post('/google', validateRequest(googleAuthSchema), AuthController.googleLogin);
router.post('/refresh-token', validateRequest(refreshTokenSchema), AuthController.refreshToken);
router.post('/forgot-password', validateRequest(forgotPasswordSchema), AuthController.forgotPassword);
router.post('/verify-reset-otp', validateRequest(verifyOtpSchema), AuthController.verifyResetOtp);
router.post('/reset-password', validateRequest(resetPasswordSchema), AuthController.resetPassword);

router.post(
  '/change-password',
  auth(),
  validateRequest(changePasswordSchema),
  AuthController.changePassword,
);
router.post('/logout', auth(), AuthController.logout);
router.get('/me', auth(), AuthController.getMe);

export const authRoutes = router;
