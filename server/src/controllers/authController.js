import { User } from '../models/User.js';
import {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  signAccessToken,
} from '../middleware/authMiddleware.js';
import { AppError, asyncHandler } from '../middleware/errorMiddleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { formatIstDateTime } from '../utils/dateAndMoneyUtils.js';
import { recordAudit } from '../services/auditService.js';

export const loginOwner = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() }).select(
    '+passwordHash'
  );

  if (!user || !(await user.verifyPassword(password))) {
    await recordAudit({
      req,
      actorType: 'public_request',
      action: 'OWNER_LOGIN_FAILED',
      entityType: 'auth',
      summary: `Failed owner login attempt for ${email.toLowerCase()}.`,
    });
    throw new AppError(
      'Invalid email address or password.',
      401,
      'INVALID_CREDENTIALS'
    );
  }

  if (!user.isActive) {
    throw new AppError(
      'This administrator account is currently inactive.',
      403,
      'ACCOUNT_INACTIVE'
    );
  }

  const accessToken = signAccessToken(user);

  user.lastLoginAt = new Date();
  await user.save();

  res.cookie(AUTH_COOKIE_NAME, accessToken, getAuthCookieOptions());

  await recordAudit({
    req,
    actorId: user._id,
    actorType: 'owner',
    action: 'OWNER_LOGIN_SUCCESS',
    entityType: 'auth',
    entityId: user._id,
    summary: `Owner ${user.email} signed in.`,
  });

  return sendSuccess(res, {
    message: 'Signed in successfully.',
    data: {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        lastLoginAtIst: formatIstDateTime(user.lastLoginAt),
      },
    },
  });
});

export const logoutOwner = asyncHandler(async (req, res) => {
  const cookieOpts = getAuthCookieOptions();
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: cookieOpts.httpOnly,
    secure: cookieOpts.secure,
    sameSite: cookieOpts.sameSite,
    path: cookieOpts.path,
    ...(cookieOpts.domain ? { domain: cookieOpts.domain } : {}),
  });

  if (req.user) {
    await recordAudit({
      req,
      actorId: req.user._id,
      actorType: 'owner',
      action: 'OWNER_LOGOUT',
      entityType: 'auth',
      entityId: req.user._id,
      summary: `Owner ${req.user.email} signed out.`,
    });
  }

  return sendSuccess(res, {
    message: 'Signed out successfully.',
  });
});

export const getCurrentOwner = asyncHandler(async (req, res) => {
  const user = req.user;
  return sendSuccess(res, {
    message: 'Authenticated owner profile retrieved.',
    data: {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        bio: user.bio,
        avatarUrl: user.avatarUrl,
        lastLoginAtIst: user.lastLoginAt
          ? formatIstDateTime(user.lastLoginAt)
          : null,
      },
    },
  });
});
