/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * API KEY ROUTES
 * Create and manage API keys for programmatic access
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { authenticateToken, requireTier, AuthenticatedRequest, prisma } from '../middleware/auth.js';

const router = Router();

// ─────────────────────────────────────────────────────────────────────────────
// LIST API KEYS
// ─────────────────────────────────────────────────────────────────────────────

router.get('/', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const keys = await prisma.apiKey.findMany({
      where: {
        userId: req.user!.id,
        revokedAt: null,
      },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        scopes: true,
        lastUsedAt: true,
        usageCount: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(keys);
  } catch (error) {
    console.error('List API keys error:', error);
    res.status(500).json({ error: 'Failed to list API keys' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// CREATE API KEY
// ─────────────────────────────────────────────────────────────────────────────

router.post(
  '/',
  authenticateToken,
  requireTier('PRO'), // API keys require PRO tier or higher
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { name, scopes } = req.body;

      if (!name) {
        res.status(400).json({ error: 'Name is required' });
        return;
      }

      // Check key limit (5 for PRO, 20 for TEAM, unlimited for ENTERPRISE)
      const existingKeys = await prisma.apiKey.count({
        where: {
          userId: req.user!.id,
          revokedAt: null,
        },
      });

      const keyLimits: Record<string, number> = {
        PRO: 5,
        TEAM: 20,
        ENTERPRISE: 1000,
      };

      const limit = keyLimits[req.user!.subscriptionTier] || 5;
      if (existingKeys >= limit) {
        res.status(400).json({
          error: 'API key limit reached',
          limit,
          upgrade: '/api/subscription/upgrade',
        });
        return;
      }

      // Generate API key: ck_ + 32 random chars
      const keyValue = `ck_${uuidv4().replace(/-/g, '')}${uuidv4().replace(/-/g, '').slice(0, 8)}`;
      const keyPrefix = keyValue.slice(0, 11); // ck_ + first 8 chars
      const keyHash = await bcrypt.hash(keyValue, 12);

      const apiKey = await prisma.apiKey.create({
        data: {
          userId: req.user!.id,
          name,
          keyHash,
          keyPrefix,
          scopes: scopes || 'chat,code,analyze',
        },
        select: {
          id: true,
          name: true,
          keyPrefix: true,
          scopes: true,
          createdAt: true,
        },
      });

      // Return the full key only once - it won't be shown again
      res.status(201).json({
        ...apiKey,
        key: keyValue,
        warning: 'Save this key now. It will not be shown again.',
      });
    } catch (error) {
      console.error('Create API key error:', error);
      res.status(500).json({ error: 'Failed to create API key' });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// UPDATE API KEY
// ─────────────────────────────────────────────────────────────────────────────

router.patch('/:id', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { name, scopes } = req.body;

    const apiKey = await prisma.apiKey.findFirst({
      where: {
        id: req.params.id,
        userId: req.user!.id,
        revokedAt: null,
      },
    });

    if (!apiKey) {
      res.status(404).json({ error: 'API key not found' });
      return;
    }

    const updated = await prisma.apiKey.update({
      where: { id: apiKey.id },
      data: {
        ...(name && { name }),
        ...(scopes && { scopes }),
      },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        scopes: true,
        lastUsedAt: true,
        usageCount: true,
        createdAt: true,
      },
    });

    res.json(updated);
  } catch (error) {
    console.error('Update API key error:', error);
    res.status(500).json({ error: 'Failed to update API key' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// REVOKE API KEY
// ─────────────────────────────────────────────────────────────────────────────

router.delete('/:id', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const apiKey = await prisma.apiKey.findFirst({
      where: {
        id: req.params.id,
        userId: req.user!.id,
        revokedAt: null,
      },
    });

    if (!apiKey) {
      res.status(404).json({ error: 'API key not found' });
      return;
    }

    await prisma.apiKey.update({
      where: { id: apiKey.id },
      data: { revokedAt: new Date() },
    });

    res.json({ message: 'API key revoked' });
  } catch (error) {
    console.error('Revoke API key error:', error);
    res.status(500).json({ error: 'Failed to revoke API key' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// VALIDATE API KEY (for external services)
// ─────────────────────────────────────────────────────────────────────────────

router.post('/validate', async (req, res: Response): Promise<void> => {
  try {
    const { key } = req.body;

    if (!key || !key.startsWith('ck_')) {
      res.status(400).json({ valid: false, error: 'Invalid key format' });
      return;
    }

    const keyPrefix = key.slice(0, 11);

    const apiKey = await prisma.apiKey.findFirst({
      where: {
        keyPrefix,
        revokedAt: null,
      },
      include: {
        user: {
          select: {
            id: true,
            subscriptionTier: true,
            tokensUsed: true,
            tokensLimit: true,
          },
        },
      },
    });

    if (!apiKey) {
      res.status(401).json({ valid: false, error: 'Key not found' });
      return;
    }

    const isValid = await bcrypt.compare(key, apiKey.keyHash);
    if (!isValid) {
      res.status(401).json({ valid: false, error: 'Invalid key' });
      return;
    }

    res.json({
      valid: true,
      scopes: apiKey.scopes.split(','),
      tier: apiKey.user.subscriptionTier,
      tokensRemaining: apiKey.user.tokensLimit - apiKey.user.tokensUsed,
    });
  } catch (error) {
    console.error('Validate API key error:', error);
    res.status(500).json({ valid: false, error: 'Validation failed' });
  }
});

export default router;
