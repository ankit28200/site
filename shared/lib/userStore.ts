import type { SubscriptionStatus } from '../types/index';

export function getDefaultSubscription(): SubscriptionStatus {
  return {
    region: 'Overseas',
    tier: 'Free',
    active: true,
    expiresAt: new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString(),
    status: 'active',
    role: 'free_tier'
  };
}

/**
 * Resolves or provisions user subscription data using relational Drizzle queries
 */
export async function getUserSubscription(email: string): Promise<SubscriptionStatus> {
  if (!email) return getDefaultSubscription();
  const cleanEmail = email.toLowerCase().trim();

  try {
    // Dynamic imports isolate connection pool drivers from Next.js Edge Middleware bundles
    const { db } = await import('../db/index');
    const { users, subscriptions } = await import('../db/schema');
    const { eq } = await import('drizzle-orm');

    // 1. Fetch user by email
    let userRow = await db.query.users.findFirst({
      where: eq(users.email, cleanEmail)
    });

    // Auto-provision user if missing
    if (!userRow) {
      const [insertedUser] = await db.insert(users).values({
        email: cleanEmail
      }).returning();
      userRow = insertedUser;
    }

    // 2. Fetch active subscription
    const subRow = await db.query.subscriptions.findFirst({
      where: eq(subscriptions.userId, userRow.id)
    });

    // Auto-provision default free tier subscription if missing
    if (!subRow) {
      const defaultPeriodEnd = new Date(Date.now() + 365 * 24 * 3600 * 1000);
      const [insertedSub] = await db.insert(subscriptions).values({
        userId: userRow.id,
        planTier: 'free_tier',
        status: 'active',
        currentPeriodEnd: defaultPeriodEnd
      }).returning();

      return {
        region: 'Overseas',
        tier: 'Free',
        active: true,
        expiresAt: insertedSub.currentPeriodEnd.toISOString(),
        status: 'active',
        role: 'free_tier'
      };
    }

    // Translate database enums to SaaS types
    const roleMap: Record<string, 'free_tier' | 'growth_tier' | 'scale_tier'> = {
      free_tier: 'free_tier',
      growth_tier: 'growth_tier',
      scale_tier: 'scale_tier'
    };

    const tierMap: Record<string, 'Free' | 'Growth' | 'Scale'> = {
      free_tier: 'Free',
      growth_tier: 'Growth',
      scale_tier: 'Scale'
    };

    return {
      region: 'Overseas',
      tier: tierMap[subRow.planTier] || 'Free',
      active: subRow.status === 'active' || subRow.status === 'past_due',
      expiresAt: subRow.currentPeriodEnd.toISOString(),
      subscriptionId: subRow.lemonSqueezySubscriptionId || undefined,
      customerId: subRow.lemonSqueezyCustomerId || undefined,
      status: subRow.status === 'past_due' ? 'past_due' : subRow.status === 'cancelled' ? 'cancelled' : subRow.status === 'expired' ? 'expired' : 'active',
      gracePeriodEnd: subRow.gracePeriodEnd?.toISOString() || undefined,
      role: roleMap[subRow.planTier] || 'free_tier'
    };
  } catch (err) {
    console.error('Relational user lookup error, returning fallback:', err);
    return getDefaultSubscription();
  }
}

/**
 * Updates subscription details in PostgreSQL via Drizzle
 */
export async function updateUserSubscription(email: string, status: SubscriptionStatus): Promise<void> {
  if (!email) return;
  const cleanEmail = email.toLowerCase().trim();

  try {
    const { db } = await import('../db/index');
    const { users, subscriptions } = await import('../db/schema');
    const { eq } = await import('drizzle-orm');

    // 1. Resolve user
    let userRow = await db.query.users.findFirst({
      where: eq(users.email, cleanEmail)
    });

    if (!userRow) {
      const [insertedUser] = await db.insert(users).values({
        email: cleanEmail
      }).returning();
      userRow = insertedUser;
    }

    // Translate SaaS roles to DB plan_tier
    const dbTierMap: Record<string, 'free_tier' | 'growth_tier' | 'scale_tier'> = {
      free_tier: 'free_tier',
      growth_tier: 'growth_tier',
      scale_tier: 'scale_tier',
      Free: 'free_tier',
      Growth: 'growth_tier',
      Scale: 'scale_tier'
    };

    const dbStatusMap: Record<string, 'active' | 'past_due' | 'cancelled' | 'expired'> = {
      active: 'active',
      past_due: 'past_due',
      cancelled: 'cancelled',
      expired: 'expired'
    };

    const planTier = dbTierMap[status.role || status.tier] || 'free_tier';
    const subStatus = dbStatusMap[status.status || 'active'] || 'active';
    const periodEnd = status.expiresAt ? new Date(status.expiresAt) : new Date(Date.now() + 30 * 24 * 3600 * 1000);
    const graceEnd = status.gracePeriodEnd ? new Date(status.gracePeriodEnd) : null;

    // 2. Upsert subscription row
    const existingSub = await db.query.subscriptions.findFirst({
      where: eq(subscriptions.userId, userRow.id)
    });

    if (existingSub) {
      await db.update(subscriptions).set({
        lemonSqueezyCustomerId: status.customerId || existingSub.lemonSqueezyCustomerId,
        lemonSqueezySubscriptionId: status.subscriptionId || existingSub.lemonSqueezySubscriptionId,
        planTier,
        status: subStatus,
        currentPeriodEnd: periodEnd,
        gracePeriodEnd: graceEnd,
        updatedAt: new Date()
      }).where(eq(subscriptions.id, existingSub.id));
    } else {
      await db.insert(subscriptions).values({
        userId: userRow.id,
        lemonSqueezyCustomerId: status.customerId,
        lemonSqueezySubscriptionId: status.subscriptionId,
        planTier,
        status: subStatus,
        currentPeriodEnd: periodEnd,
        gracePeriodEnd: graceEnd
      });
    }
  } catch (err) {
    console.error('Failed updating PostgreSQL subscriptions:', err);
  }
}
