import { Metadata } from 'next';
import { auth } from '../../../auth';
import { redirect } from 'next/navigation';
import { db } from '../../../../../shared/db/index';
import { users, apiUsageLogs } from '../../../../../shared/db/schema';
import { eq, desc, sql, and, gt } from 'drizzle-orm';
import UsageChart from './UsageChart';

export const metadata: Metadata = {
  title: 'API Analytics - SiteGPT',
};

export default async function AnalyticsPage() {
  const session = await auth();
  if (!session?.user?.email) redirect('/login');

  const userEmail = session.user.email.toLowerCase().trim();
  let userRow = await db.query.users.findFirst({ where: eq(users.email, userEmail) });
  if (!userRow) {
    const [inserted] = await db.insert(users).values({ email: userEmail }).returning();
    userRow = inserted;
  }

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const oneDayAgo = new Date(Date.now() - 24 * 3600 * 1000);

  // Recent log entries
  const recentLogs = await db
    .select()
    .from(apiUsageLogs)
    .where(eq(apiUsageLogs.userId, userRow.id))
    .orderBy(desc(apiUsageLogs.timestamp))
    .limit(50);

  // Monthly totals by provider
  const monthlyByProvider = await db
    .select({
      provider: apiUsageLogs.apiProvider,
      totalTokens: sql<number>`COALESCE(SUM(${apiUsageLogs.tokensUsed}), 0)`,
      totalCost: sql<number>`COALESCE(SUM(CAST(${apiUsageLogs.costUsd} AS NUMERIC)), 0)`,
      successCount: sql<number>`COUNT(CASE WHEN ${apiUsageLogs.status} = 'success' THEN 1 END)`,
      failCount: sql<number>`COUNT(CASE WHEN ${apiUsageLogs.status} = 'failed' THEN 1 END)`,
    })
    .from(apiUsageLogs)
    .where(and(eq(apiUsageLogs.userId, userRow.id), gt(apiUsageLogs.timestamp, thirtyDaysAgo)))
    .groupBy(apiUsageLogs.apiProvider);

  // Today's embedding tokens
  const todayTokens = await db
    .select({ total: sql<number>`COALESCE(SUM(${apiUsageLogs.tokensUsed}), 0)` })
    .from(apiUsageLogs)
    .where(and(eq(apiUsageLogs.userId, userRow.id), gt(apiUsageLogs.timestamp, oneDayAgo)));

  const todayTotal = Number(todayTokens[0]?.total || 0);
  const monthlyTokens = monthlyByProvider.reduce((s, p) => s + Number(p.totalTokens), 0);
  const monthlyCost = monthlyByProvider.reduce((s, p) => s + Number(p.totalCost), 0);
  const role = (session.user as { role?: string })?.role || 'free_tier';

  const dailyCap = role === 'free_tier' ? 1000 : null;
  const monthlyCap = role === 'growth_tier' ? 100000 : null;

  // Daily token usage query for last 30 days
  const dailyLogs = await db
    .select({
      day: sql<string>`DATE_TRUNC('day', ${apiUsageLogs.timestamp})`,
      tokens: sql<number>`COALESCE(SUM(${apiUsageLogs.tokensUsed}), 0)`,
    })
    .from(apiUsageLogs)
    .where(and(eq(apiUsageLogs.userId, userRow.id), gt(apiUsageLogs.timestamp, thirtyDaysAgo)))
    .groupBy(sql`DATE_TRUNC('day', ${apiUsageLogs.timestamp})`)
    .orderBy(sql`DATE_TRUNC('day', ${apiUsageLogs.timestamp}) ASC`);

  // Fill in missing days with 0 usage for visual continuity
  const dailyMap = new Map<string, number>();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 3600 * 1000);
    const dateStr = d.toISOString().split('T')[0];
    dailyMap.set(dateStr, 0);
  }

  dailyLogs.forEach(row => {
    if (row.day) {
      const dateStr = new Date(row.day).toISOString().split('T')[0];
      dailyMap.set(dateStr, Number(row.tokens || 0));
    }
  });

  const chartData = Array.from(dailyMap.entries()).map(([date, tokens]) => ({
    date,
    tokens,
  }));

  return (
    <div className="flex flex-col gap-xl max-w-5xl">
      {/* Header */}
      <div>
        <h1 className="font-display-lg text-ink tracking-tight">API Usage & Analytics</h1>
        <p className="font-body-md text-body mt-xs">Track embedding calls, platform deployments, and costs.</p>
      </div>

      {/* Top summary stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-md">
        {[
          {
            label: "Today's Tokens",
            value: todayTotal.toLocaleString(),
            sub: dailyCap ? `/ ${dailyCap.toLocaleString()} daily cap` : 'Unlimited',
            warn: dailyCap && todayTotal > dailyCap * 0.8,
          },
          {
            label: '30-Day Tokens',
            value: monthlyTokens.toLocaleString(),
            sub: monthlyCap ? `/ ${monthlyCap.toLocaleString()} monthly cap` : 'Unlimited',
            warn: monthlyCap && monthlyTokens > monthlyCap * 0.8,
          },
          {
            label: '30-Day Cost',
            value: `$${monthlyCost.toFixed(4)}`,
            sub: 'USD estimated',
            warn: false,
          },
          {
            label: 'Total API Calls',
            value: recentLogs.length.toLocaleString() + (recentLogs.length === 50 ? '+' : ''),
            sub: 'Last 50 events',
            warn: false,
          },
        ].map(stat => (
          <div
            key={stat.label}
            className={`p-md bg-canvas border rounded-md shadow-[0_1px_1px_#00000005,0_2px_2px_#0000000a] ${stat.warn ? 'border-warning' : 'border-hairline'}`}
          >
            <div className="font-caption-mono text-mute uppercase tracking-wider text-[11px] mb-xxs">{stat.label}</div>
            <div className="font-display-sm text-ink">{stat.value}</div>
            <div className={`font-caption mt-xxs ${stat.warn ? 'text-warning-deep' : 'text-mute'}`}>{stat.sub}</div>
          </div>
        ))}
      </div>

      {/* Daily trend visualization */}
      <UsageChart data={chartData} />

      {/* Provider breakdown */}
      {monthlyByProvider.length > 0 && (
        <div className="bg-canvas border border-hairline rounded-md shadow-[0_1px_1px_#00000005,0_2px_2px_#0000000a] overflow-hidden">
          <div className="px-md py-sm border-b border-hairline">
            <h2 className="font-display-sm text-ink">30-Day Provider Breakdown</h2>
          </div>
          <table className="w-full">
            <thead>
              <tr className="bg-canvas-soft border-b border-hairline">
                {['Provider', 'Tokens Used', 'Est. Cost', 'Successes', 'Failures'].map(h => (
                  <th key={h} className="px-sm py-xs text-left font-caption-mono text-mute uppercase tracking-wider text-[11px]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {monthlyByProvider.map((row, i) => (
                <tr key={i} className="border-b border-hairline last:border-0 hover:bg-canvas-soft transition-colors">
                  <td className="px-sm py-xs font-body-sm-strong text-ink capitalize">{row.provider}</td>
                  <td className="px-sm py-xs font-body-sm text-body">{Number(row.totalTokens).toLocaleString()}</td>
                  <td className="px-sm py-xs font-body-sm text-body">${Number(row.totalCost).toFixed(6)}</td>
                  <td className="px-sm py-xs font-body-sm text-body">{Number(row.successCount).toLocaleString()}</td>
                  <td className="px-sm py-xs font-body-sm text-body">
                    <span className={Number(row.failCount) > 0 ? 'text-error' : 'text-body'}>
                      {Number(row.failCount).toLocaleString()}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Recent events log */}
      <div className="bg-canvas border border-hairline rounded-md shadow-[0_1px_1px_#00000005,0_2px_2px_#0000000a] overflow-hidden">
        <div className="px-md py-sm border-b border-hairline">
          <h2 className="font-display-sm text-ink">Recent API Events</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead>
              <tr className="bg-canvas-soft border-b border-hairline">
                {['Timestamp', 'Provider', 'Tokens', 'Cost', 'Status', 'Details'].map(h => (
                  <th key={h} className="px-sm py-xs text-left font-caption-mono text-mute uppercase tracking-wider text-[11px]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {recentLogs.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-sm py-xl text-center font-body-sm text-mute">
                    No API events recorded yet. Start indexing URLs to see usage.
                  </td>
                </tr>
              )}
              {recentLogs.map((log) => (
                <tr key={log.id} className="border-b border-hairline last:border-0 hover:bg-canvas-soft transition-colors">
                  <td className="px-sm py-xs font-caption-mono text-mute text-[11px] whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </td>
                  <td className="px-sm py-xs font-body-sm text-ink capitalize">{log.apiProvider}</td>
                  <td className="px-sm py-xs font-body-sm text-body">{log.tokensUsed.toLocaleString()}</td>
                  <td className="px-sm py-xs font-caption-mono text-body">${parseFloat(log.costUsd).toFixed(8)}</td>
                  <td className="px-sm py-xs">
                    <span className={`font-caption-mono text-[11px] uppercase px-xs py-[2px] rounded-xs ${
                      log.status === 'success' ? 'bg-canvas-soft text-ink' : 'bg-error-soft text-error-deep'
                    }`}>
                      {log.status}
                    </span>
                  </td>
                  <td className="px-sm py-xs font-caption text-mute max-w-[200px] truncate" title={log.errorDetails || ''}>
                    {log.errorDetails || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
