import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError, asyncHandler } from './errorMiddleware.js';

export const AUTH_COOKIE_NAME = 'vp_access_token';

function getJwtSecret() {
  const secret = process.env.JWT_SECRET || env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new AppError(
      'Server authentication secret (JWT_SECRET) is not configured.',
      503,
      'AUTH_NOT_CONFIGURED'
    );
  }
  return secret;
}

export function getAuthCookieOptions() {
  const isProd = env.NODE_ENV === 'production';
  const options = {
    httpOnly: true,
    secure: isProd || env.COOKIE_SAME_SITE === 'none',
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
    maxAge: 24 * 60 * 60 * 1000,
  };

  if (env.COOKIE_DOMAIN) {
    options.domain = env.COOKIE_DOMAIN;
  }

  return options;
}

export function signAccessToken(user) {
  const secret = getJwtSecret();
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
    },
    secret,
    {
      algorithm: 'HS256',
      expiresIn: env.JWT_EXPIRES_IN,
    }
  );
}

export const authenticate = asyncHandler(async (req, _res, next) => {
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : null;

  const token = cookieToken || bearerToken;

  if (!token) {
    throw new AppError(
      'Authentication required. Please sign in as the venue owner.',
      401,
      'UNAUTHORIZED'
    );
  }

  let decoded;
  try {
    decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
  } catch {
    throw new AppError(
      'Invalid or expired authentication session.',
      401,
      'INVALID_TOKEN'
    );
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new AppError('Authenticated user no longer exists.', 401, 'UNAUTHORIZED');
  }

  if (!user.isActive) {
    throw new AppError(
      'This administrator account is currently inactive.',
      403,
      'ACCOUNT_INACTIVE'
    );
  }

  // Respect token role claim if restricted, otherwise authoritative DB role
  req.auth = {
    userId: String(user._id),
    role: decoded.role || user.role,
  };
  req.user = user;
  next();
});

export function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    const effectiveRole = req.auth?.role;
    if (!req.user || !effectiveRole || !allowedRoles.includes(effectiveRole)) {
      return next(
        new AppError(
          'You do not have permission to access this resource.',
          403,
          'FORBIDDEN'
        )
      );
    }
    return next();
  };
}

export const requireOwner = [authenticate, authorizeRoles('owner')];
