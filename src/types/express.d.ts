import { JwtPayload } from 'jsonwebtoken';

export interface IAuthUser extends JwtPayload {
  userId: string;
  email: string;
  role: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: IAuthUser;
    }
  }
}

export {};
