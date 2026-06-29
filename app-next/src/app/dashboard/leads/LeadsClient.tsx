'use client';

import { useState } from 'react';

interface Lead {
  id: string;
  email: string;
  wechatId: string;
  domain: string;
  scanScore: number;
  industry: string;
  source: string;
  createdAt: string;
}

interface Props {
  leadsList: Lead[];
  userRole: string;
  canExport: boolean;
  advancedFilters: boolean;
}

export default function LeadsClient({ leadsList, userRole, canExport, advancedFilters }: Props) {
  // Client-side filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [dateRange, setDateRange] = useState<string>('all');
  const [scoreTier, setScoreTier] = useState<string>('all');
  const [industryFilter, setIndustryFilter] = useState<string>('all');

  // Derive unique industries dynamically from the leads list
  const uniqueIndustries = Array.from(new Set(leadsList.map(l => l.industry)));

  // Filter logic
  const filteredLeads = leadsList.filter(lead => {
    // 1. Search term match (domain, email, wechatId)
    const matchesSearch =
      lead.domain.toLowerCase().includes(searchTerm.toLowerCase()) ||
      lead.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      lead.wechatId.toLowerCase().includes(searchTerm.toLowerCase());

    if (!matchesSearch) return false;

    // Advanced filters are only executed/allowed if advancedFilters (Scale tier) is true
    if (advancedFilters) {
      // 2. Date range filter
      if (dateRange !== 'all') {
        const leadDate = new Date(lead.createdAt).getTime();
        const now = Date.now();
        if (dateRange === '24h' && now - leadDate > 24 * 3600 * 1000) return false;
        if (dateRange === '7d' && now - leadDate > 7 * 24 * 3600 * 1000) return false;
        if (dateRange === '30d' && now - leadDate > 30 * 24 * 3600 * 1000) return false;
      }

      // 3. Score tier filter
      if (scoreTier !== 'all') {
        if (scoreTier === 'high' && lead.scanScore < 80) return false;
        if (scoreTier === 'medium' && (lead.scanScore < 50 || lead.scanScore >= 80)) return false;
        if (scoreTier === 'low' && lead.scanScore >= 50) return false;
      }

      // 4. Industry filter
      if (industryFilter !== 'all' && lead.industry !== industryFilter) return false;
    }

    return true;
  });

  // CSV Export utility
  function handleCsvExport() {
    if (!canExport) return;

    const headers = ['ID', 'Email', 'WeChat ID', 'Domain', 'Scan Score', 'Industry', 'Source', 'Date'];
    const rows = filteredLeads.map(l => [
      l.id,
      l.email,
      l.wechatId,
      l.domain,
      l.scanScore,
      l.industry,
      l.source,
      l.createdAt,
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(val => `"${String(val).replace(/"/g, '""')}"`).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `leads_export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  const isFree = userRole === 'free_tier';
  const isGrowth = userRole === 'growth_tier';

  return (
    <div className="flex flex-col gap-xl max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-sm border-b border-hairline pb-md">
        <div className="flex flex-col">
          <h1 className="font-display-lg text-ink tracking-tight">Leads Manager</h1>
          <p className="font-body-md text-body">Track, filter, and export prospective PLG scanner leads.</p>
        </div>

        {/* CSV Export Button */}
        <button
          onClick={handleCsvExport}
          disabled={!canExport || filteredLeads.length === 0}
          className="h-9 px-md bg-primary text-on-primary font-body-sm-strong rounded-pill-sm hover:opacity-80 disabled:opacity-30 disabled:bg-mute disabled:text-on-primary disabled:cursor-not-allowed transition-all flex items-center justify-center gap-xs"
        >
          {isFree ? '🔒 Export CSV (Pro)' : 'Export CSV'}
        </button>
      </div>

      {/* Tier Limits Banner alerts */}
      {isFree && (
        <div className="p-sm bg-warning-soft border border-warning rounded-sm font-body-sm text-warning-deep">
          Free plan is capped to a max of <strong className="font-semibold">10 leads</strong> stored, with CSV exports and filters disabled.{' '}
          <a href="/dashboard/billing" className="underline font-body-sm-strong">Upgrade Plan →</a>
        </div>
      )}
      {isGrowth && (
        <div className="p-sm bg-canvas-soft border border-hairline rounded-sm font-body-sm text-body">
          Growth plan stores up to <strong className="font-semibold">500 leads</strong>. Advanced filter dropdowns require Scale plan.{' '}
          <a href="/dashboard/billing" className="underline font-body-sm-strong">Upgrade to Scale →</a>
        </div>
      )}

      {/* Filter and Search Bar controls */}
      <div className="flex flex-col gap-sm bg-canvas border border-hairline p-md rounded-md shadow-[0_1px_1px_#00000005,0_2px_2px_#0000000a]">
        <div className="flex flex-col md:flex-row gap-sm items-center">
          <input
            id="leads-search-input"
            type="text"
            placeholder="Search leads by domain, email or WeChat..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full md:flex-grow h-10 px-sm border border-hairline rounded-sm bg-canvas text-ink font-body-sm focus:outline-none focus:border-ink transition-colors"
          />

          {!advancedFilters && (
            <div className="text-caption text-mute italic whitespace-nowrap">
              Advanced filters require Scale plan.
            </div>
          )}
        </div>

        {advancedFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-sm border-t border-hairline pt-sm">
            {/* Date range filter */}
            <div className="flex flex-col gap-xxs">
              <label className="font-caption-mono text-mute uppercase text-[10px]">Date range</label>
              <select
                id="leads-date-select"
                value={dateRange}
                onChange={e => setDateRange(e.target.value)}
                className="h-9 px-xs border border-hairline rounded-sm bg-canvas text-ink font-body-sm focus:outline-none"
              >
                <option value="all">All Time</option>
                <option value="24h">Last 24 Hours</option>
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
              </select>
            </div>

            {/* Score tier filter */}
            <div className="flex flex-col gap-xxs">
              <label className="font-caption-mono text-mute uppercase text-[10px]">Visibility Score</label>
              <select
                id="leads-score-select"
                value={scoreTier}
                onChange={e => setScoreTier(e.target.value)}
                className="h-9 px-xs border border-hairline rounded-sm bg-canvas text-ink font-body-sm focus:outline-none"
              >
                <option value="all">All Scores</option>
                <option value="high">High (80+)</option>
                <option value="medium">Medium (50-79)</option>
                <option value="low">Low (&lt;50)</option>
              </select>
            </div>

            {/* Industry filter */}
            <div className="flex flex-col gap-xxs">
              <label className="font-caption-mono text-mute uppercase text-[10px]">Industry</label>
              <select
                id="leads-industry-select"
                value={industryFilter}
                onChange={e => setIndustryFilter(e.target.value)}
                className="h-9 px-xs border border-hairline rounded-sm bg-canvas text-ink font-body-sm focus:outline-none"
              >
                <option value="all">All Industries</option>
                {uniqueIndustries.map(ind => (
                  <option key={ind} value={ind}>{ind}</option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Leads Table listing */}
      <div className="bg-canvas border border-hairline rounded-md shadow-[0_1px_1px_#00000005,0_2px_2px_#0000000a] overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="bg-canvas-soft border-b border-hairline">
              <th className="px-sm py-xs text-left font-caption-mono text-mute uppercase tracking-wider text-[11px]">Domain</th>
              <th className="px-sm py-xs text-left font-caption-mono text-mute uppercase tracking-wider text-[11px]">Score</th>
              <th className="px-sm py-xs text-left font-caption-mono text-mute uppercase tracking-wider text-[11px]">Email / WeChat</th>
              <th className="px-sm py-xs text-left font-caption-mono text-mute uppercase tracking-wider text-[11px]">Industry</th>
              <th className="px-sm py-xs text-left font-caption-mono text-mute uppercase tracking-wider text-[11px]">Source</th>
              <th className="px-sm py-xs text-left font-caption-mono text-mute uppercase tracking-wider text-[11px]">Captured Date</th>
            </tr>
          </thead>
          <tbody>
            {filteredLeads.length === 0 && (
              <tr>
                <td colSpan={6} className="px-sm py-xl text-center font-body-sm text-mute">
                  No matching leads found.
                </td>
              </tr>
            )}
            {filteredLeads.map((lead) => (
              <tr key={lead.id} className="border-b border-hairline last:border-0 hover:bg-canvas-soft transition-colors font-body-sm">
                <td className="px-sm py-xs font-body-sm-strong text-ink">{lead.domain}</td>
                <td className="px-sm py-xs">
                  <span className={`font-semibold text-xs px-xs py-[2px] rounded-full ${
                    lead.scanScore >= 80 ? 'bg-link-bg-soft text-link' : 'bg-warning-soft text-warning-deep'
                  }`}>
                    {lead.scanScore}/100
                  </span>
                </td>
                <td className="px-sm py-xs text-body">
                  <div className="flex flex-col">
                    {lead.email && <span className="text-ink font-medium">{lead.email}</span>}
                    {lead.wechatId && <span className="text-mute text-xs">WeChat: {lead.wechatId}</span>}
                  </div>
                </td>
                <td className="px-sm py-xs text-body">{lead.industry}</td>
                <td className="px-sm py-xs">
                  <span className="font-caption-mono text-mute bg-canvas-soft-2 px-xs py-[2px] rounded-xs text-[11px] uppercase">
                    {lead.source}
                  </span>
                </td>
                <td className="px-sm py-xs font-caption text-mute">
                  {new Date(lead.createdAt).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
