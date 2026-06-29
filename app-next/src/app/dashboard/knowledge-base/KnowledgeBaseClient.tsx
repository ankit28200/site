'use client';

import { useState } from 'react';
import { deleteKnowledgeSource, ingestUrlAction } from './actions';

interface KbEntry {
  sourceUrl: string;
  chunkCount: number;
  locale: string;
  lastIndexed: string;
}

interface Props {
  kbStats: KbEntry[];
  totalChunks: number;
  totalSources: number;
  userRole: string;
}

export default function KnowledgeBaseClient({ kbStats, totalChunks, totalSources, userRole }: Props) {
  const [entries, setEntries] = useState<KbEntry[]>(kbStats);
  const [url, setUrl] = useState('');
  const locale = 'en';
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [deletingUrl, setDeletingUrl] = useState<string | null>(null);

  async function handleIngest(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    setLoading(true);
    setMsg(null);
    const res = await ingestUrlAction(url.trim(), locale);
    setLoading(false);
    if (res.success) {
      setMsg({ type: 'success', text: `Indexed successfully. ${res.chunksCreated} chunks created.` });
      setUrl('');
      // Optimistically add to list
      setEntries(prev => [
        { sourceUrl: url.trim(), chunkCount: res.chunksCreated || 0, locale, lastIndexed: new Date().toISOString() },
        ...prev.filter(e => e.sourceUrl !== url.trim()),
      ]);
    } else {
      setMsg({ type: 'error', text: res.error || 'Ingestion failed.' });
    }
  }

  async function handleDelete(sourceUrl: string) {
    setDeletingUrl(sourceUrl);
    const res = await deleteKnowledgeSource(sourceUrl);
    setDeletingUrl(null);
    if (res.success) {
      setEntries(prev => prev.filter(e => e.sourceUrl !== sourceUrl));
    } else {
      setMsg({ type: 'error', text: res.error || 'Delete failed.' });
    }
  }

  const isFree = userRole === 'free_tier';

  return (
    <div className="flex flex-col gap-xl max-w-4xl">
      {/* Header */}
      <div className="flex flex-col gap-xs">
        <h1 className="font-display-lg text-ink tracking-tight">Knowledge Base</h1>
        <p className="font-body-md text-body">Manage indexed sources powering your AI agents.</p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-md">
        {[
          { label: 'Total Sources', value: totalSources },
          { label: 'Total Chunks', value: totalChunks.toLocaleString() },
          { label: 'Your Plan', value: userRole.replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase()) },
        ].map(stat => (
          <div key={stat.label} className="p-md bg-canvas border border-hairline rounded-md shadow-[0_1px_1px_#00000005,0_2px_2px_#0000000a]">
            <div className="font-caption-mono text-mute uppercase tracking-wider mb-xxs">{stat.label}</div>
            <div className="font-display-sm text-ink">{stat.value}</div>
          </div>
        ))}
      </div>

      {/* Ingest URL form */}
      <div className="p-lg bg-canvas border border-hairline rounded-md shadow-[0_1px_1px_#00000005,0_2px_2px_#0000000a]">
        <h2 className="font-display-sm text-ink mb-md">Add New Source</h2>
        {isFree && (
          <div className="mb-md p-sm bg-link-bg-soft border border-link/20 rounded-sm font-body-sm text-link">
            Free plan: index up to 100 chunks. Upgrade for unlimited chunks and priority support.{' '}
            <a href="/dashboard/billing" className="underline font-body-sm-strong">See plans →</a>
          </div>
        )}
        <form onSubmit={handleIngest} className="flex flex-col gap-sm">
          <div className="flex gap-sm">
            <input
              id="kb-url-input"
              type="url"
              placeholder="https://yoursite.com"
              value={url}
              onChange={e => setUrl(e.target.value)}
              required
              className="flex-1 h-10 px-sm border border-hairline rounded-sm font-body-sm text-ink bg-canvas focus:outline-none focus:border-ink transition-colors"
            />
            <input type="hidden" name="locale" value={locale} />
          </div>
          {msg && (
            <div className={`p-sm rounded-sm font-body-sm ${msg.type === 'success' ? 'bg-canvas-soft text-ink' : 'bg-error-soft text-error-deep'}`}>
              {msg.text}
            </div>
          )}
          <button
            id="kb-ingest-btn"
            type="submit"
            disabled={loading}
            className="self-start h-9 px-md bg-primary text-on-primary font-body-sm-strong rounded-pill-sm hover:opacity-80 disabled:opacity-50 transition-opacity"
          >
            {loading ? 'Indexing…' : 'Index URL'}
          </button>
        </form>
      </div>

      {/* Sources table */}
      <div className="bg-canvas border border-hairline rounded-md overflow-hidden shadow-[0_1px_1px_#00000005,0_2px_2px_#0000000a]">
        <table className="w-full">
          <thead>
            <tr className="border-b border-hairline bg-canvas-soft">
              <th className="px-sm py-xs text-left font-caption-mono text-mute uppercase tracking-wider text-[11px]">Source URL</th>
              <th className="px-sm py-xs text-left font-caption-mono text-mute uppercase tracking-wider text-[11px]">Chunks</th>
              <th className="px-sm py-xs text-left font-caption-mono text-mute uppercase tracking-wider text-[11px]">Locale</th>
              <th className="px-sm py-xs text-left font-caption-mono text-mute uppercase tracking-wider text-[11px]">Last Indexed</th>
              <th className="px-sm py-xs text-left font-caption-mono text-mute uppercase tracking-wider text-[11px]"></th>
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 && (
              <tr>
                <td colSpan={5} className="px-sm py-xl text-center font-body-sm text-mute">
                  No sources indexed yet. Add a URL above to get started.
                </td>
              </tr>
            )}
            {entries.map((entry, i) => (
              <tr key={i} className="border-b border-hairline last:border-0 hover:bg-canvas-soft transition-colors">
                <td className="px-sm py-xs font-body-sm text-ink max-w-[240px] truncate" title={entry.sourceUrl}>
                  {entry.sourceUrl}
                </td>
                <td className="px-sm py-xs font-body-sm text-body">{entry.chunkCount.toLocaleString()}</td>
                <td className="px-sm py-xs">
                  <span className="font-caption-mono text-mute bg-canvas-soft-2 px-xs py-[2px] rounded-xs text-[11px] uppercase">
                    {entry.locale}
                  </span>
                </td>
                <td className="px-sm py-xs font-caption text-mute">
                  {new Date(entry.lastIndexed).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </td>
                <td className="px-sm py-xs text-right">
                  <button
                    onClick={() => handleDelete(entry.sourceUrl)}
                    disabled={deletingUrl === entry.sourceUrl}
                    className="font-body-sm text-error hover:text-error-deep disabled:opacity-40 transition-colors"
                  >
                    {deletingUrl === entry.sourceUrl ? 'Deleting…' : 'Delete'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
