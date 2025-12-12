/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * SUBSCRIPTION ROUTES
 * Stripe integration for payments and subscriptions
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { Router, Response } from 'express';
import Stripe from 'stripe';
import { authenticateToken, AuthenticatedRequest, prisma } from '../middleware/auth.js';

const router = Router();

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2025-02-24.acacia',
});

// Tier configuration
interface TierConfig {
  tokensLimit: number;
  priceId?: string;
  price: number;
  features: string[];
}

const TIER_CONFIG: Record<string, TierConfig> = {
  FREE: {
    tokensLimit: 10000,
    priceId: undefined,
    price: 0,
    features: ['Basic chat', 'Code completion', 'Community support'],
  },
  PRO: {
    tokensLimit: 100000,
    priceId: process.env.STRIPE_PRICE_ID_PRO,
    price: 20,
    features: ['Unlimited chat', 'Advanced completion', 'Priority support', 'API access'],
  },
  TEAM: {
    tokensLimit: 500000,
    priceId: process.env.STRIPE_PRICE_ID_TEAM,
    price: 50,
    features: ['Team collaboration', 'Shared workspaces', 'Admin dashboard', 'Priority support'],
  },
  ENTERPRISE: {
    tokensLimit: -1, // Unlimited
    priceId: process.env.STRIPE_PRICE_ID_ENTERPRISE,
    price: 200,
    features: ['Unlimited tokens', 'Custom integrations', 'SLA', 'Dedicated support', 'On-premise option'],
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// GET PLANS
// ─────────────────────────────────────────────────────────────────────────────

router.get('/plans', async (req, res: Response): Promise<void> => {
  res.json(TIER_CONFIG);
});

// ─────────────────────────────────────────────────────────────────────────────
// GET CURRENT SUBSCRIPTION
// ─────────────────────────────────────────────────────────────────────────────

router.get('/current', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        subscriptionTier: true,
        subscriptionId: true,
        subscriptionStatus: true,
        tokensLimit: true,
        tokensUsed: true,
        stripeCustomerId: true,
      },
    });

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const tierConfig = TIER_CONFIG[user.subscriptionTier] || TIER_CONFIG.FREE;

    res.json({
      tier: user.subscriptionTier,
      status: user.subscriptionStatus || 'active',
      tokensLimit: user.tokensLimit,
      tokensUsed: user.tokensUsed,
      tokensRemaining: user.tokensLimit === -1 ? 'Unlimited' : user.tokensLimit - user.tokensUsed,
      features: tierConfig.features,
      price: tierConfig.price,
    });
  } catch (error) {
    console.error('Get subscription error:', error);
    res.status(500).json({ error: 'Failed to get subscription' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// CREATE CHECKOUT SESSION
// ─────────────────────────────────────────────────────────────────────────────

router.post('/checkout', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { tier, successUrl, cancelUrl } = req.body;

    if (!tier || !['PRO', 'TEAM', 'ENTERPRISE'].includes(tier)) {
      res.status(400).json({ error: 'Invalid tier' });
      return;
    }

    const tierConfig = TIER_CONFIG[tier];
    if (!tierConfig || !tierConfig.priceId) {
      res.status(400).json({ error: 'Tier not available for purchase' });
      return;
    }

    // Get or create Stripe customer
    let user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    let customerId = user.stripeCustomerId;

    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        metadata: { userId: user.id },
      });
      customerId = customer.id;

      await prisma.user.update({
        where: { id: user.id },
        data: { stripeCustomerId: customerId },
      });
    }

    // Create checkout session
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [
        {
          price: tierConfig.priceId,
          quantity: 1,
        },
      ],
      success_url: successUrl || `${process.env.CORS_ORIGIN}/dashboard?success=true`,
      cancel_url: cancelUrl || `${process.env.CORS_ORIGIN}/pricing?canceled=true`,
      metadata: {
        userId: user.id,
        tier,
      },
    });

    res.json({ sessionId: session.id, url: session.url });
  } catch (error) {
    console.error('Checkout error:', error);
    res.status(500).json({ error: 'Failed to create checkout session' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// CUSTOMER PORTAL (Manage subscription)
// ─────────────────────────────────────────────────────────────────────────────

router.post('/portal', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { returnUrl } = req.body;

    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user?.stripeCustomerId) {
      res.status(400).json({ error: 'No subscription found' });
      return;
    }

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: returnUrl || `${process.env.CORS_ORIGIN}/dashboard`,
    });

    res.json({ url: portalSession.url });
  } catch (error) {
    console.error('Portal error:', error);
    res.status(500).json({ error: 'Failed to create portal session' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// CANCEL SUBSCRIPTION
// ─────────────────────────────────────────────────────────────────────────────

router.post('/cancel', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user?.subscriptionId) {
      res.status(400).json({ error: 'No active subscription' });
      return;
    }

    // Cancel at period end
    await stripe.subscriptions.update(user.subscriptionId, {
      cancel_at_period_end: true,
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { subscriptionStatus: 'canceling' },
    });

    res.json({ message: 'Subscription will be canceled at period end' });
  } catch (error) {
    console.error('Cancel error:', error);
    res.status(500).json({ error: 'Failed to cancel subscription' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// USAGE HISTORY
// ─────────────────────────────────────────────────────────────────────────────

router.get('/usage', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { period = '30d' } = req.query;

    let startDate = new Date();
    switch (period) {
      case '7d':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case '30d':
        startDate.setDate(startDate.getDate() - 30);
        break;
      case '90d':
        startDate.setDate(startDate.getDate() - 90);
        break;
      default:
        startDate.setDate(startDate.getDate() - 30);
    }

    const usage = await prisma.usageRecord.findMany({
      where: {
        userId: req.user!.id,
        createdAt: { gte: startDate },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Aggregate by type
    const byType: Record<string, number> = {};
    let totalTokens = 0;

    for (const record of usage) {
      byType[record.type] = (byType[record.type] || 0) + record.tokens;
      totalTokens += record.tokens;
    }

    // Daily breakdown
    const byDay: Record<string, number> = {};
    for (const record of usage) {
      const day = record.createdAt.toISOString().split('T')[0];
      byDay[day] = (byDay[day] || 0) + record.tokens;
    }

    res.json({
      totalTokens,
      byType,
      byDay,
      records: usage.slice(0, 100),
    });
  } catch (error) {
    console.error('Usage error:', error);
    res.status(500).json({ error: 'Failed to get usage' });
  }
});

export default router;
