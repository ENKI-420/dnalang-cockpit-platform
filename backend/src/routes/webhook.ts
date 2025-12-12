/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * STRIPE WEBHOOK HANDLER
 * Process subscription events from Stripe
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { Router, Request, Response } from 'express';
import Stripe from 'stripe';
import { prisma } from '../middleware/auth.js';

const router = Router();

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2025-02-24.acacia',
});

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';

// Tier token limits
const TIER_TOKENS: Record<string, number> = {
  FREE: 10000,
  PRO: 100000,
  TEAM: 500000,
  ENTERPRISE: -1, // Unlimited
};

// ─────────────────────────────────────────────────────────────────────────────
// WEBHOOK HANDLER
// ─────────────────────────────────────────────────────────────────────────────

router.post('/', async (req: Request, res: Response): Promise<void> => {
  const sig = req.headers['stripe-signature'] as string;

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message);
    res.status(400).send(`Webhook Error: ${err.message}`);
    return;
  }

  console.log(`[Webhook] Received event: ${event.type}`);

  try {
    switch (event.type) {
      case 'checkout.session.completed':
        await handleCheckoutComplete(event.data.object as Stripe.Checkout.Session);
        break;

      case 'customer.subscription.created':
      case 'customer.subscription.updated':
        await handleSubscriptionUpdate(event.data.object as Stripe.Subscription);
        break;

      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
        break;

      case 'invoice.paid':
        await handleInvoicePaid(event.data.object as Stripe.Invoice);
        break;

      case 'invoice.payment_failed':
        await handlePaymentFailed(event.data.object as Stripe.Invoice);
        break;

      default:
        console.log(`[Webhook] Unhandled event type: ${event.type}`);
    }

    res.json({ received: true });
  } catch (error) {
    console.error('Webhook handler error:', error);
    res.status(500).json({ error: 'Webhook handler failed' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// EVENT HANDLERS
// ─────────────────────────────────────────────────────────────────────────────

async function handleCheckoutComplete(session: Stripe.Checkout.Session): Promise<void> {
  const userId = session.metadata?.userId;
  const tier = session.metadata?.tier;

  if (!userId || !tier) {
    console.error('[Webhook] Missing metadata in checkout session');
    return;
  }

  console.log(`[Webhook] Checkout complete for user ${userId}, tier ${tier}`);

  await prisma.user.update({
    where: { id: userId },
    data: {
      subscriptionTier: tier as any,
      subscriptionId: session.subscription as string,
      subscriptionStatus: 'active',
      tokensLimit: TIER_TOKENS[tier] || 10000,
      tokensUsed: 0, // Reset on new subscription
    },
  });

  // Create subscription record
  if (session.subscription) {
    const subscription = await stripe.subscriptions.retrieve(session.subscription as string);
    await prisma.subscription.upsert({
      where: { stripeSubscriptionId: subscription.id },
      create: {
        stripeSubscriptionId: subscription.id,
        stripeCustomerId: subscription.customer as string,
        stripePriceId: subscription.items.data[0].price.id,
        status: subscription.status,
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
      },
      update: {
        status: subscription.status,
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
      },
    });
  }
}

async function handleSubscriptionUpdate(subscription: Stripe.Subscription): Promise<void> {
  console.log(`[Webhook] Subscription updated: ${subscription.id}, status: ${subscription.status}`);

  // Find user by stripe customer ID
  const user = await prisma.user.findFirst({
    where: { stripeCustomerId: subscription.customer as string },
  });

  if (!user) {
    console.error('[Webhook] User not found for subscription update');
    return;
  }

  // Determine tier from price
  const priceId = subscription.items.data[0]?.price.id;
  let tier = 'FREE';

  if (priceId === process.env.STRIPE_PRICE_ID_PRO) tier = 'PRO';
  else if (priceId === process.env.STRIPE_PRICE_ID_TEAM) tier = 'TEAM';
  else if (priceId === process.env.STRIPE_PRICE_ID_ENTERPRISE) tier = 'ENTERPRISE';

  await prisma.user.update({
    where: { id: user.id },
    data: {
      subscriptionTier: tier as any,
      subscriptionStatus: subscription.status,
      tokensLimit: TIER_TOKENS[tier] || 10000,
    },
  });

  // Update subscription record
  await prisma.subscription.upsert({
    where: { stripeSubscriptionId: subscription.id },
    create: {
      stripeSubscriptionId: subscription.id,
      stripeCustomerId: subscription.customer as string,
      stripePriceId: priceId || '',
      status: subscription.status,
      currentPeriodStart: new Date(subscription.current_period_start * 1000),
      currentPeriodEnd: new Date(subscription.current_period_end * 1000),
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
    },
    update: {
      status: subscription.status,
      currentPeriodStart: new Date(subscription.current_period_start * 1000),
      currentPeriodEnd: new Date(subscription.current_period_end * 1000),
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
    },
  });
}

async function handleSubscriptionDeleted(subscription: Stripe.Subscription): Promise<void> {
  console.log(`[Webhook] Subscription deleted: ${subscription.id}`);

  const user = await prisma.user.findFirst({
    where: { stripeCustomerId: subscription.customer as string },
  });

  if (!user) {
    console.error('[Webhook] User not found for subscription deletion');
    return;
  }

  // Downgrade to free tier
  await prisma.user.update({
    where: { id: user.id },
    data: {
      subscriptionTier: 'FREE',
      subscriptionId: null,
      subscriptionStatus: 'canceled',
      tokensLimit: TIER_TOKENS.FREE,
    },
  });
}

async function handleInvoicePaid(invoice: Stripe.Invoice): Promise<void> {
  console.log(`[Webhook] Invoice paid: ${invoice.id}`);

  // Reset monthly token usage on successful payment
  const user = await prisma.user.findFirst({
    where: { stripeCustomerId: invoice.customer as string },
  });

  if (user) {
    await prisma.user.update({
      where: { id: user.id },
      data: { tokensUsed: 0 },
    });
  }
}

async function handlePaymentFailed(invoice: Stripe.Invoice): Promise<void> {
  console.log(`[Webhook] Payment failed: ${invoice.id}`);

  const user = await prisma.user.findFirst({
    where: { stripeCustomerId: invoice.customer as string },
  });

  if (user) {
    await prisma.user.update({
      where: { id: user.id },
      data: { subscriptionStatus: 'past_due' },
    });
  }
}

export default router;
