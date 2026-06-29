'use server';

import { auth } from '../../../auth';
import { getUserSubscription, updateUserSubscription } from 'shared/lib/userStore';

export interface InvoiceItem {
  id: string;
  amount: string;
  status: 'paid' | 'pending' | 'failed';
  date: string;
  downloadUrl: string;
}

/**
 * Generate signed Lemon Squeezy checkout link for active subscription plans
 */
export async function createCheckoutLinkAction(planType: 'growth_tier' | 'scale_tier') {
  const session = await auth();
  if (!session || !session.user) {
    return { success: false, error: 'Unauthorized.' };
  }

  const email = session.user.email || 'user@example.com';

  // Choose standard Lemon Squeezy store variant ID matching requested plan
  const variantId = planType === 'scale_tier' ? '7001' : '3001';

  // Construct official Lemon Squeezy checkout link (prefilled with buyer details)
  const checkoutUrl = `https://sitegpt.lemonsqueezy.com/checkout/buy/${variantId}?checkout[email]=${encodeURIComponent(email)}&checkout[custom_fields][user_id]=${encodeURIComponent(email)}`;

  return {
    success: true,
    url: checkoutUrl
  };
}

/**
 * Generate Lemon Squeezy Billing Customer Portal Link
 */
export async function createPortalLinkAction() {
  const session = await auth();
  if (!session || !session.user) {
    return { success: false, error: 'Unauthorized.' };
  }

  const email = session.user.email || '';
  const sub = await getUserSubscription(email);

  if (!sub.customerId) {
    return { 
      success: false, 
      error: 'No active billing profile found. Please subscribe to a paid tier first.' 
    };
  }

  // Returns official customer portal URL mapping
  const portalUrl = `https://sitegpt.lemonsqueezy.com/billing/portal?customer_id=${sub.customerId}`;

  return {
    success: true,
    url: portalUrl
  };
}

/**
 * Fetch invoice listings
 */
export async function getInvoiceHistoryAction() {
  const session = await auth();
  if (!session || !session.user) {
    return [];
  }

  const email = session.user.email || '';
  const sub = await getUserSubscription(email);

  if (!sub.subscriptionId) {
    return [];
  }

  // Mock billing invoice data fetched based on subscription status
  const invoices: InvoiceItem[] = [
    {
      id: `INV-${sub.subscriptionId.substr(0, 6)}`,
      amount: sub.role === 'scale_tier' ? '$799.00' : '$299.00',
      status: sub.status === 'past_due' ? 'failed' : 'paid',
      date: new Date().toLocaleDateString(),
      downloadUrl: `https://sitegpt.lemonsqueezy.com/billing/invoices/${sub.subscriptionId}`
    }
  ];

  return invoices;
}

/**
 * DEV ONLY — Directly updates the logged-in user's subscription tier in the database.
 * Use this in local dev to test plan-gating without a real Lemon Squeezy subscription.
 */
export async function simulateSubscriptionAction(role: 'free_tier' | 'growth_tier' | 'scale_tier') {
  const session = await auth();
  if (!session?.user?.email) return { success: false, error: 'Not authenticated' };

  const email = session.user.email;
  const existing = await getUserSubscription(email);

  const tierMap = { free_tier: 'Free', growth_tier: 'Growth', scale_tier: 'Scale' } as const;

  await updateUserSubscription(email, {
    ...existing,
    tier: tierMap[role],
    role,
    active: true,
    status: 'active',
    expiresAt: new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString(),
    gracePeriodEnd: undefined,
  });

  return { success: true, role };
}
