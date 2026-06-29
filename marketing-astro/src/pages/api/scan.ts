export const prerender = false;

import type { APIRoute } from 'astro';
import { runWebsiteScan } from '@shared/lib/firecrawl.js';

export const GET: APIRoute = async (context) => {
  try {
    const url = context.url.searchParams.get('url');
    if (!url) {
      return new Response(JSON.stringify({ error: 'Missing url parameter' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const report = await runWebsiteScan(url);
    return new Response(JSON.stringify(report), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    console.error('Scan API error:', err);
    return new Response(JSON.stringify({ error: err.message || 'Internal scan error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
