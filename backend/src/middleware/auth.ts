/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * AUTHENTICATION MIDDLEWARE
 * JWT-based authentication with API key support
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'default-secret-change-me';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    subscriptionTier: string;
    tokensLimit: number;
    tokensUsed: number;
  };
}

/**
 * Verify JWT token
 */
export const authenticateToken = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      res.status(401).json({ error: 'No authorization header' });
      return;
    }

    // Check for API key (starts with ck_)
    if (authHeader.startsWith('Bearer ck_')) {
      const apiKey = authHeader.slice(7);
      await authenticateApiKey(apiKey, req, res, next);
      return;
    }

    // JWT token
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7);

      try {
        const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };

        const user = await prisma.user.findUnique({
          where: { id: decoded.userId },
          select: {
            id: true,
            email: true,
            subscriptionTier: true,
            tokensLimit: true,
            tokensUsed: true,
          },
        });

        if (!user) {
          res.status(401).json({ error: 'User not found' });
          return;
        }

        req.user = user;
        next();
      } catch (jwtError) {
        res.status(401).json({ error: 'Invalid token' });
        return;
      }
    } else {
      res.status(401).json({ error: 'Invalid authorization format' });
    }
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(500).json({ error: 'Authentication failed' });
  }
};

/**
 * Authenticate using API key
 */
async function authenticateApiKey(
  apiKey: string,
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Hash the API key to compare
    const keyHash = await bcrypt.hash(apiKey, 10);

    // Find API key by prefix (first 8 chars after ck_)
    const keyPrefix = apiKey.slice(0, 11); // ck_ + 8 chars

    const storedKey = await prisma.apiKey.findFirst({
      where: {
        keyPrefix,
        revokedAt: null,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            subscriptionTier: true,
            tokensLimit: true,
            tokensUsed: true,
          },
        },
      },
    });

    if (!storedKey) {
      res.status(401).json({ error: 'Invalid API key' });
      return;
    }

    // Verify the full key hash
    const isValid = await bcrypt.compare(apiKey, storedKey.keyHash);
    if (!isValid) {
      res.status(401).json({ error: 'Invalid API key' });
      return;
    }

    // Update last used
    await prisma.apiKey.update({
      where: { id: storedKey.id },
      data: {
        lastUsedAt: new Date(),
        usageCount: { increment: 1 },
      },
    });

    req.user = storedKey.user;
    next();
  } catch (error) {
    console.error('API key auth error:', error);
    res.status(500).json({ error: 'API key authentication failed' });
  }
}

/**
 * Check if user has tokens remaining
 */
export const checkTokenLimit = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  if (req.user.tokensUsed >= req.user.tokensLimit) {
    res.status(429).json({
      error: 'Token limit exceeded',
      tokensUsed: req.user.tokensUsed,
      tokensLimit: req.user.tokensLimit,
      upgrade: '/api/subscription/upgrade',
    });
    return;
  }

  next();
};

/**
 * Require specific subscription tier
 */
export const requireTier = (minTier: string) => {
  const tierOrder = ['FREE', 'PRO', 'TEAM', 'ENTERPRISE'];

  return async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    const userTierIndex = tierOrder.indexOf(req.user.subscriptionTier);
    const requiredTierIndex = tierOrder.indexOf(minTier);

    if (userTierIndex < requiredTierIndex) {
      res.status(403).json({
        error: 'Subscription upgrade required',
        currentTier: req.user.subscriptionTier,
        requiredTier: minTier,
        upgrade: '/api/subscription/upgrade',
      });
      return;
    }

    next();
  };
};

export { prisma };
