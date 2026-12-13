import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AppError } from '../errors/AppError';
import { UserRepository } from '../repositories/userRepository';
import { AuthTokenPayload, PublicUser, UserRecord } from '../types/models';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface AuthResponse {
  token: string;
  user: PublicUser;
}

/**
 * Handles user registration, login credential verification, and JWT issuance.
 */
export class AuthService {
  private readonly jwtSecret: string;

  constructor(private readonly userRepo: UserRepository, jwtSecret?: string) {
    this.jwtSecret = jwtSecret || process.env.JWT_SECRET || 'dev-secret-change-in-production';
  }

  register(input: { name?: unknown; email?: unknown; password?: unknown }): AuthResponse {
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const password = typeof input.password === 'string' ? input.password : '';

    if (name.length < 2) {
      throw new AppError('Name must be at least 2 characters long', 400);
    }
    if (!EMAIL_REGEX.test(email)) {
      throw new AppError('A valid email address is required', 400);
    }
    if (password.length < 6) {
      throw new AppError('Password must be at least 6 characters long', 400);
    }

    const existing = this.userRepo.findByEmail(email);
    if (existing) {
      throw new AppError('Email is already registered', 409);
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    // Public registration always creates a standard 'user' account.
    const user = this.userRepo.create(name, email, passwordHash, 'user');
    const token = this.signToken(user);

    return { token, user };
  }

  login(input: { email?: unknown; password?: unknown }): AuthResponse {
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const password = typeof input.password === 'string' ? input.password : '';

    if (!email || !password) {
      throw new AppError('Email and password are required', 400);
    }

    const record = this.userRepo.findByEmail(email);
    if (!record || !bcrypt.compareSync(password, record.password_hash)) {
      throw new AppError('Invalid email or password', 401);
    }

    const user = this.toPublicUser(record);
    const token = this.signToken(user);

    return { token, user };
  }

  getProfile(userId: number): PublicUser {
    const record = this.userRepo.findById(userId);
    if (!record) {
      throw new AppError('User not found', 404);
    }
    return this.toPublicUser(record);
  }

  verifyToken(token: string): AuthTokenPayload {
    try {
      return jwt.verify(token, this.jwtSecret) as AuthTokenPayload;
    } catch {
      throw new AppError('Invalid or expired authentication token', 401);
    }
  }

  private signToken(user: PublicUser): string {
    const payload: AuthTokenPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
    };
    return jwt.sign(payload, this.jwtSecret, { expiresIn: '24h' });
  }

  private toPublicUser(record: UserRecord): PublicUser {
    return {
      id: record.id,
      name: record.name,
      email: record.email,
      role: record.role,
    };
  }
}
