export const prerender = false;

import type { APIRoute } from 'astro';
import { db } from '@shared/db/index.js';
import { users, leads } from '@shared/db/schema.js';
import { getUserSubscription } from '@shared/lib/userStore.js';
import { eq, count } from 'drizzle-orm';

// Simple in-memory rate-limiter (5 requests per IP per hour)
const ipCache = new Map<string, { count: number; resetTime: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const record = ipCache.get(ip);

  if (!record || now > record.resetTime) {
    ipCache.set(ip, { count: 1, resetTime: now + 3600 * 1000 });
    return true;
  }

  if (record.count >= 5) {
    return false;
  }

  record.count++;
  return true;
}

export const POST: APIRoute = async (context) => {
  try {
    // 1. CORS origin validation
    const origin = context.request.headers.get('origin') || context.request.headers.get('referer') || '';
    const isAllowedOrigin =
      origin.includes('localhost') ||
      origin.includes('127.0.0.1') ||
      origin.includes('plg-saas.com');

    if (!isAllowedOrigin) {
      return new Response(JSON.stringify({ error: 'CORS policy violation' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 2. IP Rate Limit check (with safe check for StaticClientAddressNotAvailable in static mode)
    let ip = '127.0.0.1';
    try {
      ip = context.clientAddress || context.request.headers.get('x-forwarded-for') || '127.0.0.1';
    } catch {
      ip = context.request.headers.get('x-forwarded-for') || '127.0.0.1';
    }

    if (!checkRateLimit(ip)) {
      return new Response(JSON.stringify({ error: 'Rate limit exceeded. Max 5 submissions per hour.' }), {
        status: 429,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 3. Parse and validate body
    const body = await context.request.json();
    const { email, wechat, domain, scanScore, industry, userId } = body;

    if (!domain || typeof scanScore !== 'number' || !industry) {
      return new Response(JSON.stringify({ error: 'Missing required scan metrics.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const trimmedEmail = (email || '').trim().toLowerCase();
    const trimmedWechat = (wechat || '').trim();

    if (!trimmedEmail && !trimmedWechat) {
      return new Response(JSON.stringify({ error: 'Email or WeChat ID is required.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (trimmedEmail && !/\S+@\S+\.\S+/.test(trimmedEmail)) {
      return new Response(JSON.stringify({ error: 'Invalid email address format.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 4. Resolve Target User ID (the dashboard tenant/partner)
    let targetUserId = userId;
    let targetUserEmail = '';

    if (targetUserId) {
      const existingUser = await db.query.users.findFirst({
        where: eq(users.id, targetUserId),
      });
      if (existingUser) {
        targetUserEmail = existingUser.email;
      } else {
        targetUserId = null;
      }
    }

    // Fallback to the first user in the database if no valid targetUserId is supplied
    if (!targetUserId) {
      const firstUser = await db.query.users.findFirst();
      if (firstUser) {
        targetUserId = firstUser.id;
        targetUserEmail = firstUser.email;
      } else {
        // Create a default system admin/user if database is empty
        const defaultEmail = 'admin@plg-saas.com';
        const [newAdmin] = await db.insert(users).values({ email: defaultEmail }).returning();
        targetUserId = newAdmin.id;
        targetUserEmail = newAdmin.email;
      }
    }

    // 5. Subscription Gating Limits Enforcement
    const sub = await getUserSubscription(targetUserEmail);
    const role = sub.role || 'free_tier';

    // Count existing leads for this user
    const [leadsCountResult] = await db
      .select({ val: count() })
      .from(leads)
      .where(eq(leads.userId, targetUserId));

    const totalLeads = leadsCountResult?.val || 0;

    if (role === 'free_tier' && totalLeads >= 10) {
      return new Response(JSON.stringify({ error: 'Storage cap reached (max 10 leads on Free plan).' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (role === 'growth_tier' && totalLeads >= 500) {
      return new Response(JSON.stringify({ error: 'Storage cap reached (max 500 leads on Growth plan).' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 6. Insert lead
    await db.insert(leads).values({
      userId: targetUserId,
      email: trimmedEmail || null,
      wechatId: trimmedWechat || null,
      domain,
      scanScore,
      industry,
      source: 'seo-scanner',
    });

    return new Response(JSON.stringify({
      success: true,
      message: 'Report sent to your email',
      downloadUrl: '/reports/seo-audit-report-mock.pdf',
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    console.error('Lead capture submit error:', err);
    return new Response(JSON.stringify({ error: 'Internal server error processing lead capture.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
