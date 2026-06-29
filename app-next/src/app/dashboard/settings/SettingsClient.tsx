'use client';

import { useState } from 'react';
import { saveApiKeys } from './actions';

interface Props {
  userEmail: string;
  userRole: string;
}

interface ApiKeyField {
  id: string;
  label: string;
  envKey: string;
  placeholder: string;
  description: string;
  requiredFor: string;
  tier?: string;
}

const API_KEY_FIELDS: ApiKeyField[] = [
  {
    id: 'openai-key',
    label: 'OpenAI API Key',
    envKey: 'OPENAI_API_KEY',
    placeholder: 'sk-...',
    description: 'Used for text-embedding-3-small (English) and GPT Assistants API deployment.',
    requiredFor: 'Embeddings (EN) + ChatGPT deployment',
    tier: 'All plans',
  },
  {
    id: 'perplexity-key',
    label: 'Perplexity API Key',
    envKey: 'PERPLEXITY_API_KEY',
    placeholder: 'pplx-...',
    description: 'Used to submit site indexing requests to Perplexity Search.',
    requiredFor: 'Perplexity distribution',
    tier: 'Growth + Scale',
  },
  {
    id: 'firecrawl-key',
    label: 'Firecrawl API Key',
    envKey: 'FIRECRAWL_API_KEY',
    placeholder: 'fc-...',
    description: 'Used to crawl and extract clean markdown from web pages during knowledge base ingestion.',
    requiredFor: 'URL ingestion',
    tier: 'All plans',
  },
  {
    id: 'ls-api-key',
    label: 'Lemon Squeezy API Key',
    envKey: 'LEMONSQUEEZY_API_KEY',
    placeholder: 'eyJ...',
    description: 'Server-side key used to generate signed checkout URLs and query subscription status.',
    requiredFor: 'Billing & subscriptions',
    tier: 'All plans',
  },
  {
    id: 'ls-webhook-secret',
    label: 'Lemon Squeezy Webhook Secret',
    envKey: 'LEMONSQUEEZY_WEBHOOK_SECRET',
    placeholder: 'whsec_...',
    description: 'Signing secret to validate all incoming webhook payloads from Lemon Squeezy.',
    requiredFor: 'Billing webhooks',
    tier: 'All plans',
  },
];

export default function SettingsClient({ userEmail, userRole }: Props) {
  const [keys, setKeys] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'api-keys' | 'account'>('api-keys');

  function handleChange(envKey: string, value: string) {
    setKeys(prev => ({ ...prev, [envKey]: value }));
    setSaved(false);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    const res = await saveApiKeys(keys);
    setSaving(false);
    if (res.success) {
      setSaved(true);
    } else {
      setError(res.error || 'Failed to save keys.');
    }
  }

  const roleBadgeColor =
    userRole === 'scale_tier' ? 'bg-primary text-on-primary' :
    userRole === 'growth_tier' ? 'bg-canvas-soft text-ink' :
    'bg-canvas-soft-2 text-mute';

  return (
    <div className="flex flex-col gap-xl max-w-3xl">
      {/* Header */}
      <div>
        <h1 className="font-display-lg text-ink tracking-tight">Settings</h1>
        <p className="font-body-md text-body mt-xs">Configure API keys and account preferences.</p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-xxs border-b border-hairline">
        {(['api-keys', 'account'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-md py-sm font-body-sm-strong transition-colors border-b-2 -mb-px ${
              activeTab === tab
                ? 'border-ink text-ink'
                : 'border-transparent text-body hover:text-ink'
            }`}
          >
            {tab === 'api-keys' ? 'API Keys' : 'Account'}
          </button>
        ))}
      </div>

      {activeTab === 'api-keys' && (
        <form onSubmit={handleSave} className="flex flex-col gap-lg">
          {/* Security notice */}
          <div className="p-sm bg-canvas-soft border border-hairline rounded-sm font-body-sm text-body flex gap-sm items-start">
            <span className="text-lg leading-none">🔒</span>
            <div>
              <span className="font-body-sm-strong text-ink">Server-only storage.</span> Keys are stored as environment variables on the server and are never exposed to client-side bundles. They are redacted in all UI displays.
            </div>
          </div>

          {API_KEY_FIELDS.map(field => (
            <div key={field.id} className="p-lg bg-canvas border border-hairline rounded-md shadow-[0_1px_1px_#00000005,0_2px_2px_#0000000a]">
              <div className="flex items-start justify-between mb-xs">
                <div>
                  <label htmlFor={field.id} className="font-body-sm-strong text-ink block">{field.label}</label>
                  <code className="font-caption-mono text-mute text-[11px]">{field.envKey}</code>
                </div>
                <span className="font-caption text-[11px] bg-canvas-soft-2 text-mute px-xs py-[2px] rounded-xs whitespace-nowrap ml-sm">
                  {field.tier}
                </span>
              </div>
              <p className="font-body-sm text-body mb-sm">{field.description}</p>
              <div className="flex gap-sm items-center">
                <input
                  id={field.id}
                  type="password"
                  placeholder={field.placeholder}
                  value={keys[field.envKey] || ''}
                  onChange={e => handleChange(field.envKey, e.target.value)}
                  className="flex-1 h-10 px-sm border border-hairline rounded-sm font-caption-mono text-ink bg-canvas focus:outline-none focus:border-ink transition-colors text-sm"
                  autoComplete="new-password"
                />
                <span className="font-caption text-mute whitespace-nowrap">{field.requiredFor}</span>
              </div>
            </div>
          ))}

          {error && (
            <div className="p-sm bg-error-soft border border-error rounded-sm font-body-sm text-error-deep">{error}</div>
          )}
          {saved && (
            <div className="p-sm bg-canvas-soft border border-hairline rounded-sm font-body-sm text-ink">
              ✓ Keys saved successfully. Restart the server for changes to take effect.
            </div>
          )}

          <button
            id="settings-save-btn"
            type="submit"
            disabled={saving}
            className="self-start h-9 px-md bg-primary text-on-primary font-body-sm-strong rounded-pill-sm hover:opacity-80 disabled:opacity-50 transition-opacity"
          >
            {saving ? 'Saving…' : 'Save API Keys'}
          </button>
        </form>
      )}

      {activeTab === 'account' && (
        <div className="flex flex-col gap-lg">
          {/* Account info card */}
          <div className="p-lg bg-canvas border border-hairline rounded-md shadow-[0_1px_1px_#00000005,0_2px_2px_#0000000a]">
            <h2 className="font-display-sm text-ink mb-md">Account Details</h2>
            <div className="flex flex-col gap-sm">
              <div className="flex justify-between items-center py-sm border-b border-hairline">
                <span className="font-body-sm text-body">Email</span>
                <span className="font-body-sm-strong text-ink">{userEmail}</span>
              </div>
              <div className="flex justify-between items-center py-sm border-b border-hairline">
                <span className="font-body-sm text-body">Plan</span>
                <span className={`font-caption-mono text-[11px] uppercase px-sm py-[3px] rounded-full ${roleBadgeColor}`}>
                  {userRole.replace('_tier', '').replace('_', ' ')}
                </span>
              </div>
              <div className="flex justify-between items-center py-sm">
                <span className="font-body-sm text-body">Upgrade</span>
                <a
                  href="/dashboard/billing"
                  className="font-body-sm-strong text-link hover:text-link-deep transition-colors"
                >
                  Manage Subscription →
                </a>
              </div>
            </div>
          </div>

          {/* Platform limits card */}
          <div className="p-lg bg-canvas border border-hairline rounded-md shadow-[0_1px_1px_#00000005,0_2px_2px_#0000000a]">
            <h2 className="font-display-sm text-ink mb-md">Plan Limits</h2>
            <div className="flex flex-col gap-xs">
              {[
                { label: 'Daily embedding tokens', value: userRole === 'free_tier' ? '1,000' : userRole === 'growth_tier' ? '~3,333 (100k/mo)' : 'Unlimited' },
                { label: 'Monthly embedding tokens', value: userRole === 'free_tier' ? '~30k equiv.' : userRole === 'growth_tier' ? '100,000' : 'Unlimited' },
                { label: 'Max deployments', value: userRole === 'free_tier' ? '0' : userRole === 'growth_tier' ? '10' : 'Unlimited' },
                { label: 'Distribution channels', value: userRole === 'free_tier' ? 'None' : userRole === 'growth_tier' ? 'ChatGPT, Perplexity, Gemini' : 'All platforms' },
                { label: 'Custom CNAME', value: userRole === 'scale_tier' ? '✓ Enabled' : '✗ Scale only' },
              ].map(item => (
                <div key={item.label} className="flex justify-between items-center py-xs border-b border-hairline last:border-0">
                  <span className="font-body-sm text-body">{item.label}</span>
                  <span className="font-body-sm-strong text-ink">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
