import { getUserSubscription } from './userStore';
import type { SubscriptionStatus } from '../types/index';

/**
 * Persists an API call record into postgres via Drizzle
 */
export async function logApiUsage(
  email: string,
  provider: string,
  tokens: number,
  cost: number,
  status: 'success' | 'failed',
  errorDetails?: string
): Promise<void> {
  if (!email) return;

  try {
    const { db } = await import('../db/index');
    const { users, apiUsageLogs } = await import('../db/schema');
    const { eq } = await import('drizzle-orm');

    const cleanEmail = email.toLowerCase().trim();
    let userRow = await db.query.users.findFirst({
      where: eq(users.email, cleanEmail)
    });

    if (!userRow) {
      const [insertedUser] = await db.insert(users).values({ email: cleanEmail }).returning();
      userRow = insertedUser;
    }

    await db.insert(apiUsageLogs).values({
      userId: userRow.id,
      apiProvider: provider,
      tokensUsed: tokens,
      costUsd: cost.toFixed(8),
      status,
      errorDetails: errorDetails || null
    });
  } catch (err) {
    console.error('Failed writing API usage logs:', err);
  }
}

/**
 * Enforces tier quota limits before making external provider calls
 */
export async function checkUserApiLimits(
  email: string,
  actionType: 'embedding' | 'deployment',
  tokensRequest: number = 0
): Promise<{ allowed: boolean; error?: string }> {
  try {
    const { db } = await import('../db/index');
    const { users, apiUsageLogs, deployedAgents } = await import('../db/schema');
    const { eq, and, gt, sql } = await import('drizzle-orm');

    const cleanEmail = email.toLowerCase().trim();
    let userRow = await db.query.users.findFirst({
      where: eq(users.email, cleanEmail)
    });

    if (!userRow) {
      // Auto-provision user
      const [insertedUser] = await db.insert(users).values({ email: cleanEmail }).returning();
      userRow = insertedUser;
    }

    const sub = await getUserSubscription(cleanEmail);
    const activeRole = sub.role || 'free_tier';

    // 1. FREE PLAN GATES
    if (activeRole === 'free_tier') {
      if (actionType === 'deployment') {
        return {
          allowed: false,
          error: 'Free tier accounts are blocked from distributing agents. Upgrade to a paid plan to unlock integrations.'
        };
      }

      // Check daily embedding tokens cap (1000 tokens per 24 hours)
      const oneDayAgo = new Date(Date.now() - 24 * 3600 * 1000);
      const usageToday = await db.select({
        total: sql<number>`COALESCE(SUM(${apiUsageLogs.tokensUsed}), 0)`
      })
      .from(apiUsageLogs)
      .where(
        and(
          eq(apiUsageLogs.userId, userRow.id),
          gt(apiUsageLogs.timestamp, oneDayAgo)
        )
      );

      const tokensUsed = Number(usageToday[0]?.total || 0);
      if (tokensUsed + tokensRequest > 1000) {
        return {
          allowed: false,
          error: `Daily token limit exceeded. Free tier is capped at 1,000 embedding tokens/day. Current usage: ${tokensUsed} tokens. Upgrade to Growth or Scale for larger limits.`
        };
      }

      return { allowed: true };
    }

    // 2. GROWTH PLAN GATES
    if (activeRole === 'growth_tier') {
      if (actionType === 'deployment') {
        // Capped at max 10 deployments
        const activeDeploys = await db.select({
          count: sql<number>`COALESCE(COUNT(${deployedAgents.id}), 0)`
        })
        .from(deployedAgents)
        .where(eq(deployedAgents.userId, userRow.id));

        const deploysCount = Number(activeDeploys[0]?.count || 0);
        if (deploysCount >= 10) {
          return {
            allowed: false,
            error: 'Growth Partner plan is capped at a maximum of 10 deployed agents. Upgrade to Scale to enable unlimited deployment configurations.'
          };
        }

        return { allowed: true };
      }

      // Check monthly embedding tokens cap (100,000 tokens per 30 days)
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 3600 * 1000);
      const usageMonth = await db.select({
        total: sql<number>`COALESCE(SUM(${apiUsageLogs.tokensUsed}), 0)`
      })
      .from(apiUsageLogs)
      .where(
        and(
          eq(apiUsageLogs.userId, userRow.id),
          gt(apiUsageLogs.timestamp, thirtyDaysAgo)
        )
      );

      const tokensUsed = Number(usageMonth[0]?.total || 0);
      if (tokensUsed + tokensRequest > 100000) {
        return {
          allowed: false,
          error: `Monthly token limit exceeded. Growth plan is capped at 100,000 embedding tokens/month. Current usage: ${tokensUsed} tokens. Upgrade to Scale for unlimited tokens.`
        };
      }

      return { allowed: true };
    }

    // 3. SCALE PLAN GATES
    if (activeRole === 'scale_tier') {
      return { allowed: true };
    }

    return { allowed: true };
  } catch (err) {
    console.error('Error verifying API quotas limits:', err);
    return { allowed: true }; // Fallback to allow if database limits verification crashes
  }
}
