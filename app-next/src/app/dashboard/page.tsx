import React from 'react';
import { Metadata } from 'next';
import { Globe } from 'lucide-react';
import { auth } from '../../auth';
import { redirect } from 'next/navigation';
import { db } from '../../../../shared/db/index';
import { users, knowledgeChunks, deployedAgents, apiUsageLogs } from '../../../../shared/db/schema';
import { eq, count, sql } from 'drizzle-orm';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Dashboard - SiteGPT',
};

export default async function DashboardHome() {
  const session = await auth();
  if (!session?.user?.email) redirect('/login');

  const userEmail = session.user.email.toLowerCase().trim();
  let userRow = await db.query.users.findFirst({ where: eq(users.email, userEmail) });
  if (!userRow) {
    const [inserted] = await db.insert(users).values({ email: userEmail }).returning();
    userRow = inserted;
  }


  const [chunkCountResult] = await db
    .select({ count: count(knowledgeChunks.id) })
    .from(knowledgeChunks)
    .where(eq(knowledgeChunks.userId, userRow.id));

  const [agentCountResult] = await db
    .select({ count: count(deployedAgents.id) })
    .from(deployedAgents)
    .where(eq(deployedAgents.userId, userRow.id));

  const [tokenResult] = await db
    .select({ total: sql<number>`COALESCE(SUM(${apiUsageLogs.tokensUsed}), 0)` })
    .from(apiUsageLogs)
    .where(eq(apiUsageLogs.userId, userRow.id));

  const [monthlyTokenResult] = await db
    .select({ total: sql<number>`COALESCE(SUM(${apiUsageLogs.tokensUsed}), 0)` })
    .from(apiUsageLogs)
    .where(eq(apiUsageLogs.userId, userRow.id));

  const [apiCallsResult] = await db
    .select({ count: count(apiUsageLogs.id) })
    .from(apiUsageLogs)
    .where(eq(apiUsageLogs.userId, userRow.id));

  const [sourcesResult] = await db
    .select({ count: sql<number>`COUNT(DISTINCT ${knowledgeChunks.sourceUrl})` })
    .from(knowledgeChunks)
    .where(eq(knowledgeChunks.userId, userRow.id));

  // Recent deployed agents for the activity table
  const recentAgents = await db
    .select()
    .from(deployedAgents)
    .where(eq(deployedAgents.userId, userRow.id))
    .orderBy(sql`${deployedAgents.createdAt} DESC`)
    .limit(5);

  const stats = [
    {
      name: 'Knowledge Chunks',
      value: Number(chunkCountResult?.count || 0).toLocaleString(),
      sub: `${Number(sourcesResult?.count || 0)} sources indexed`,
      href: '/dashboard/knowledge-base',
    },
    {
      name: 'Deployed Agents',
      value: Number(agentCountResult?.count || 0).toLocaleString(),
      sub: 'Across all platforms',
      href: '/dashboard/agents',
    },
    {
      name: 'Lifetime API Calls',
      value: Number(apiCallsResult?.count || 0).toLocaleString(),
      sub: `${Number(tokenResult?.total || 0).toLocaleString()} tokens total`,
      href: '/dashboard/analytics',
    },
    {
      name: '30-Day Tokens',
      value: Number(monthlyTokenResult?.total || 0).toLocaleString(),
      sub: 'Embedding + deployment',
      href: '/dashboard/analytics',
    },
  ];

  const role = (session.user as { role?: string })?.role || 'free_tier';

  return (
    <div className="flex flex-col gap-lg">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-hairline pb-md gap-sm">
        <div className="flex flex-col">
          <h1 className="font-display-lg text-ink tracking-tight">Overview.</h1>
          <p className="font-body-sm text-body">Your SiteGPT dashboard — real-time agent and knowledge base metrics.</p>
        </div>
        <div className="flex items-center gap-xs bg-canvas border border-hairline px-sm py-xxs rounded-full font-caption text-body w-fit">
          <Globe className="w-3.5 h-3.5 text-link animate-pulse" />
          Live Sync
        </div>
      </header>

      {/* Real metric cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-md">
        {stats.map((stat) => (
          <Link
            key={stat.name}
            href={stat.href}
            className="bg-canvas border border-hairline p-lg rounded-md shadow-[0_1px_1px_#00000005,0_2px_2px_#0000000a] flex flex-col gap-xxs hover:border-ink transition-colors group"
          >
            <span className="font-caption-mono text-mute uppercase tracking-wider text-[11px]">{stat.name}</span>
            <span className="font-display-md text-ink mt-xxs">{stat.value}</span>
            <span className="font-caption text-mute group-hover:text-body transition-colors">{stat.sub}</span>
          </Link>
        ))}
      </section>

      {/* Activity + Quick Actions */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-lg">
        {/* Recent agents table */}
        <div className="lg:col-span-2 bg-canvas border border-hairline p-lg rounded-md shadow-[0_1px_1px_#00000005,0_2px_2px_#0000000a] flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <h3 className="font-display-sm text-ink">Recent Agents</h3>
            <Link href="/dashboard/agents" className="font-body-sm text-link hover:text-link-deep transition-colors">
              View all →
            </Link>
          </div>

          {recentAgents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-xl gap-sm text-center">
              <div className="w-12 h-12 rounded-full bg-canvas-soft-2 flex items-center justify-center text-xl">🤖</div>
              <p className="font-body-sm text-body">No agents deployed yet.</p>
              <Link
                href="/dashboard/agent-builder"
                className="h-8 px-md bg-primary text-on-primary font-body-sm-strong rounded-pill-sm hover:opacity-80 transition-opacity flex items-center"
              >
                Build your first agent
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-canvas-soft border-b border-hairline">
                    {['Agent Name', 'Platforms', 'Status', 'Created'].map(h => (
                      <th key={h} className="py-xs px-sm font-caption-mono text-mute text-[11px] uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {recentAgents.map((agent) => (
                    <tr key={agent.id} className="border-b border-hairline last:border-0 hover:bg-canvas-soft transition-colors">
                      <td className="py-xs px-sm font-body-sm-strong text-ink">{agent.name}</td>
                      <td className="py-xs px-sm font-caption text-mute">
                        {(agent.enabledPlatforms || []).join(', ') || '—'}
                      </td>
                      <td className="py-xs px-sm">
                        <span className={`font-caption-mono text-[11px] uppercase px-xs py-[2px] rounded-xs ${
                          agent.status === 'active' ? 'bg-canvas-soft text-ink' :
                          agent.status === 'error' ? 'bg-error-soft text-error-deep' :
                          'bg-warning-soft text-warning-deep'
                        }`}>
                          {agent.status}
                        </span>
                      </td>
                      <td className="py-xs px-sm font-caption text-mute">
                        {new Date(agent.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Quick actions panel */}
        <div className="bg-primary text-on-primary p-lg rounded-md shadow-[0_2px_2px_#0000000a,0_8px_16px_-4px_#0000000a] flex flex-col justify-between relative overflow-hidden">
          <div className="absolute bottom-[-10%] right-[-10%] w-32 h-32 bg-white/5 rounded-full" />

          <div className="flex flex-col gap-sm relative z-10">
            <span className="font-caption-mono text-cyan uppercase tracking-wider text-[10px]">Quick Actions</span>
            <h3 className="font-display-sm text-on-primary">What would you like to do?</h3>
            <p className="font-body-sm text-on-primary/60 leading-relaxed">
              {role === 'free_tier'
                ? 'You are on the free plan. Upgrade to deploy agents to ChatGPT, Perplexity, and Gemini.'
                : 'Index a new knowledge source or deploy your agent to more AI platforms.'}
            </p>
          </div>

          <div className="flex flex-col gap-xs mt-lg relative z-10">
            <Link
              href="/dashboard/knowledge-base"
              className="h-9 bg-canvas text-ink font-body-sm-strong rounded-pill-sm flex items-center justify-center hover:bg-canvas-soft-2 transition-colors"
            >
              + Index Knowledge Source
            </Link>
            <Link
              href="/dashboard/agent-builder"
              className="h-9 bg-white/10 text-on-primary font-body-sm-strong rounded-pill-sm flex items-center justify-center hover:bg-white/20 transition-colors border border-white/20"
            >
              Build New Agent
            </Link>
            {role === 'free_tier' && (
              <Link
                href="/dashboard/billing"
                className="h-9 bg-cyan text-ink font-body-sm-strong rounded-pill-sm flex items-center justify-center hover:opacity-90 transition-opacity"
              >
                Upgrade Plan ↗
              </Link>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
