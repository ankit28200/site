import { authMiddleware } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

function getRateLimit(ip: string): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const windowMs = 60_000;
  const maxRequests = 60;
  const entry = rateLimitStore.get(ip);

  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(ip, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1 };
  }

  if (entry.count >= maxRequests) {
    return { allowed: false, remaining: 0 };
  }

  entry.count++;
  return { allowed: true, remaining: maxRequests - entry.count };
}

export default authMiddleware({
  publicRoutes: [
    '/',
    '/login',
    '/signup',
    '/auth-error',
    '/api/auth(.*)',
    '/api/lemon-squeezy/webhook',
  ],
  signInUrl: '/login',
  afterAuth(_auth, req) {
    const response = NextResponse.next();

    response.headers.set('X-Frame-Options', 'DENY');
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

    if (req.nextUrl.protocol === 'https:') {
      response.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
    }

    const isApi = req.nextUrl.pathname.startsWith('/api');
    if (isApi) {
      const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';
      const { allowed, remaining } = getRateLimit(ip);
      response.headers.set('X-RateLimit-Remaining', String(remaining));

      if (!allowed) {
        return new NextResponse(JSON.stringify({ error: 'Too many requests. Please slow down.' }), {
          status: 429,
          headers: { 'Content-Type': 'application/json', 'Retry-After': '60' },
        });
      }
    }

    return response;
  },
});

export const config = {
  matcher: '/((?!_next|_vercel|monitoring|.*\\..*).*)',
};
