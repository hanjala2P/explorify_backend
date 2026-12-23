import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt, { SignOptions } from 'jsonwebtoken';
import { IAuthUser } from '../../../types/express';
import { config } from '../../config';

export interface ITokenPayload {
  userId: string;
  email: string;
  role: string;
}

export const hashPassword = async (password: string): Promise<string> => {
  return bcrypt.hash(password, config.bcrypt_salt_rounds);
};

export const comparePassword = async (
  plainPassword: string,
  hashedPassword: string,
): Promise<boolean> => {
  return bcrypt.compare(plainPassword, hashedPassword);
};

export const createToken = (payload: ITokenPayload, secret: string, expiresIn: string): string => {
  const options: SignOptions = {
    expiresIn: expiresIn as SignOptions['expiresIn'],
  };
  return jwt.sign(payload, secret, options);
};

export const verifyToken = (token: string, secret: string): IAuthUser => {
  return jwt.verify(token, secret) as IAuthUser;
};

export const generateOtp = (): string => {
  return crypto.randomInt(100000, 999999).toString();
};
