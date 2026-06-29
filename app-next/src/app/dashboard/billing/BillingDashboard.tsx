'use client';

import React, { useState, useEffect } from 'react';
import { createCheckoutLinkAction, createPortalLinkAction, getInvoiceHistoryAction, simulateSubscriptionAction, type InvoiceItem } from './actions';
import { CreditCard, Building, Zap, Loader2, ExternalLink, Calendar } from 'lucide-react';
import type { SubscriptionStatus } from 'shared/types';

interface DashboardProps {
  sub: SubscriptionStatus;
  activeAgentCount: number;
  totalChunks: number;
}

export default function BillingDashboard({ sub, activeAgentCount, totalChunks }: DashboardProps) {
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [loadingPortal, setLoadingPortal] = useState<boolean>(false);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [error, setError] = useState<string>('');
  const [sandboxLoading, setSandboxLoading] = useState<string | null>(null);
  const [sandboxMsg, setSandboxMsg] = useState<string>('');

  const activeRole = sub.role || 'free_tier';

  // Load Invoices
  useEffect(() => {
    async function loadInvoices() {
      try {
        const list = await getInvoiceHistoryAction();
        setInvoices(list);
      } catch (err) {
        console.warn('Failed loading invoices:', err);
      }
    }
    loadInvoices();
  }, [sub]);

  // Handle Checkout Redirect
  const handleSubscribe = async (plan: 'growth_tier' | 'scale_tier') => {
    setLoadingPlan(plan);
    setError('');
    try {
      const res = await createCheckoutLinkAction(plan);
      if (res.success && res.url) {
        // Redirect to Lemon Squeezy signed URL checkout
        window.open(res.url, '_blank');
      } else {
        setError(res.error || 'Failed generating checkout links.');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Checkout action error.');
    } finally {
      setLoadingPlan(null);
    }
  };

  // Handle Portal Redirect
  const handlePortal = async () => {
    setLoadingPortal(true);
    setError('');
    try {
      const res = await createPortalLinkAction();
      if (res.success && res.url) {
        window.open(res.url, '_blank');
      } else {
        setError(res.error || 'Portal generation failed.');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Portal link failure.');
    } finally {
      setLoadingPortal(false);
    }
  };

  // Limit computations - Generous free tier to let users experience full value
  const maxChunks = activeRole === 'free_tier' ? 100 : activeRole === 'growth_tier' ? 1000 : 99999;
  const chunkPercent = Math.min(100, (totalChunks / (maxChunks === 99999 ? 10000 : maxChunks)) * 100);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-lg items-start">
      
      {/* Left Column: Active Subscription details and Usage metrics */}
      <div className="lg:col-span-5 flex flex-col gap-md">
        
        {/* Active plan card */}
        <div className="bg-canvas border border-hairline p-lg rounded-md shadow-subtle flex flex-col gap-sm">
          <h3 className="font-caption-mono text-mute uppercase tracking-wider text-xs">Active Plan Status</h3>
          
          <div className="flex items-center gap-sm bg-canvas-soft border border-hairline p-sm rounded-sm">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary">
              <CreditCard className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="font-body-sm-strong text-ink font-semibold">
                {activeRole === 'free_tier' && 'Free Diagnostic Tier'}
                {activeRole === 'growth_tier' && 'Growth Partner Plan'}
                {activeRole === 'scale_tier' && 'Scale Agency Plan'}
              </span>
              <span className="font-caption text-mute">Lemon Squeezy Merchant Billing</span>
            </div>
          </div>

          {sub.status === 'past_due' && (
            <div className="p-xs bg-warning-soft border border-warning-deep/20 rounded-sm text-xs text-warning-deep flex flex-col gap-xxs">
              <span className="font-semibold">⚠️ Payment Failure Grace Period Active</span>
              <span>Resolve invoice payment within 3 days. Grace period end: {new Date(sub.gracePeriodEnd || '').toLocaleDateString()}</span>
            </div>
          )}

          {sub.subscriptionId && (
            <div className="flex items-center gap-xxs text-xs text-mute font-caption mt-xxs">
              <Calendar className="w-4 h-4 text-mute" />
              <span>Expires / Renews: {new Date(sub.expiresAt).toLocaleDateString()}</span>
            </div>
          )}

          {error && (
            <div className="p-xs bg-error/5 border border-error/20 rounded-sm text-xs text-error font-medium">
              {error}
            </div>
          )}

          {/* Portal Button */}
          {sub.subscriptionId && (
            <button 
              onClick={handlePortal}
              disabled={loadingPortal}
              className="h-10 w-full bg-canvas border border-hairline hover:bg-canvas-soft-2 font-body-sm-strong text-ink rounded-pill flex items-center justify-center gap-xs transition-colors mt-xs"
            >
              {loadingPortal ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Open Self-Serve Billing Portal'}
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Real-time Workspace Footprint metrics */}
        <div className="bg-canvas border border-hairline p-lg rounded-md shadow-subtle flex flex-col gap-sm">
          <h3 className="font-caption-mono text-mute uppercase tracking-wider text-xs font-semibold">Workspace Footprint</h3>
          
          <div className="flex flex-col gap-xxs mt-xxs">
            <div className="flex justify-between text-xs font-body-sm text-body">
              <span>Vector Chunks Created</span>
              <span>{totalChunks} / {maxChunks === 99999 ? 'Unlimited' : maxChunks}</span>
            </div>
            <div className="w-full bg-canvas-soft-2 h-2 rounded-full overflow-hidden">
              <div 
                className="bg-primary h-full transition-all duration-300"
                style={{ width: `${chunkPercent}%` }}
              />
            </div>
          </div>

          <div className="flex justify-between text-xs text-mute border-t border-hairline pt-xs mt-xxs font-caption">
            <span>Deployed Agents: {activeAgentCount}</span>
            <span>Billing status: <strong className="text-link uppercase font-caption-mono">{sub.status || 'Free'}</strong></span>
          </div>
        </div>

      </div>

      {/* Right Column: Lemon Squeezy checkouts and invoices history */}
      <div className="lg:col-span-7 flex flex-col gap-md">
        
        {/* Tier Subscriptions checkouts list */}
        <div className="bg-canvas border border-hairline p-lg rounded-md shadow-subtle flex flex-col gap-md">
          <h3 className="font-display-sm text-ink">Choose Global Plan Tiers</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
            
            {/* Growth Partner */}
            <div className={`border p-md rounded-md flex flex-col justify-between gap-md ${
              activeRole === 'growth_tier' ? 'border-primary bg-primary/[0.02]' : 'border-hairline bg-canvas'
            }`}>
              <div className="flex flex-col gap-xxs">
                <span className="font-caption-mono text-mute uppercase text-[10px]">Tier 01</span>
                <h4 className="font-body-sm-strong text-ink flex items-center gap-xxs">
                  <Zap className="w-4 h-4 text-warning-deep" />
                  Growth Partner
                </h4>
                <span className="font-display-md text-ink mt-xxs">$299<span className="text-caption text-mute font-normal">/mo</span></span>
                <p className="font-caption text-body leading-relaxed border-t border-hairline pt-xs mt-xxs">
                  White-label PDF reports with custom client dashboards.
                </p>
              </div>

              <button
                onClick={() => handleSubscribe('growth_tier')}
                disabled={activeRole === 'growth_tier' || loadingPlan === 'growth_tier'}
                className={`h-9 w-full rounded-sm font-body-sm-strong flex items-center justify-center gap-xs transition-colors ${
                  activeRole === 'growth_tier' 
                    ? 'bg-canvas-soft-2 text-mute border border-hairline cursor-default' 
                    : 'bg-primary text-on-primary hover:opacity-90'
                }`}
              >
                {loadingPlan === 'growth_tier' ? <Loader2 className="w-4 h-4 animate-spin" /> : activeRole === 'growth_tier' ? 'Active Plan' : 'Subscribe via USD Checkout'}
              </button>
            </div>

            {/* Scale Agency */}
            <div className={`border p-md rounded-md flex flex-col justify-between gap-md ${
              activeRole === 'scale_tier' ? 'border-primary bg-primary/[0.02]' : 'border-hairline bg-canvas'
            }`}>
              <div className="flex flex-col gap-xxs">
                <span className="font-caption-mono text-mute uppercase text-[10px]">Tier 02</span>
                <h4 className="font-body-sm-strong text-ink flex items-center gap-xxs">
                  <Building className="w-4 h-4 text-link" />
                  Scale Agency
                </h4>
                <span className="font-display-md text-ink mt-xxs">$799<span className="text-caption text-mute font-normal">/mo</span></span>
                <p className="font-caption text-body leading-relaxed border-t border-hairline pt-xs mt-xxs">
                  Enable CNAME mapping scanner.yourdomain.com.
                </p>
              </div>

              <button
                onClick={() => handleSubscribe('scale_tier')}
                disabled={activeRole === 'scale_tier' || loadingPlan === 'scale_tier'}
                className={`h-9 w-full rounded-sm font-body-sm-strong flex items-center justify-center gap-xs transition-colors ${
                  activeRole === 'scale_tier' 
                    ? 'bg-canvas-soft-2 text-mute border border-hairline cursor-default' 
                    : 'bg-primary text-on-primary hover:opacity-90'
                }`}
              >
                {loadingPlan === 'scale_tier' ? <Loader2 className="w-4 h-4 animate-spin" /> : activeRole === 'scale_tier' ? 'Active Plan' : 'Subscribe via USD Checkout'}
              </button>
            </div>

          </div>
        </div>

        {/* Invoice history */}
        <div className="bg-canvas border border-hairline p-lg rounded-md shadow-subtle flex flex-col gap-sm">
          <h4 className="font-body-sm-strong text-ink">Invoice Receipt History</h4>
          
          {invoices.length === 0 ? (
            <span className="font-body-sm text-mute text-center py-sm border border-dashed border-hairline rounded-sm">No transaction records generated yet.</span>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-body-sm text-xs">
                <thead>
                  <tr className="bg-canvas-soft border-b border-hairline text-mute font-caption-mono">
                    <th className="py-xs px-sm">Invoice ID</th>
                    <th className="py-xs px-sm">Date</th>
                    <th className="py-xs px-sm">Amount</th>
                    <th className="py-xs px-sm">Status</th>
                    <th className="py-xs px-sm text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-canvas-soft-2/50 text-body">
                      <td className="py-xs px-sm font-semibold text-ink">{inv.id}</td>
                      <td className="py-xs px-sm">{inv.date}</td>
                      <td className="py-xs px-sm text-ink">{inv.amount}</td>
                      <td className="py-xs px-sm">
                        <span className={`px-xs py-[2px] rounded-full font-semibold ${
                          inv.status === 'paid' ? 'bg-success/10 text-success' : 'bg-error/10 text-error'
                        }`}>
                          {inv.status}
                        </span>
                      </td>
                      <td className="py-xs px-sm text-right">
                        <a 
                          href={inv.downloadUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-link hover:underline flex items-center gap-xxs justify-end"
                        >
                          Invoice PDF
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>

      {/* ===== DEV SANDBOX PANEL — local development only ===== */}
      <div className="mt-lg border-t-2 border-dashed border-warning-deep/40 pt-lg flex flex-col gap-sm">
        <div className="flex items-center gap-sm">
          <span className="text-[10px] font-caption-mono text-warning-deep uppercase tracking-wider font-semibold bg-warning-deep/10 px-xs py-[2px] rounded-full">🔧 Dev Sandbox</span>
          <span className="font-caption text-mute text-xs">Simulate subscription tier for local testing — not available in production.</span>
        </div>

        {sandboxMsg && (
          <div className="p-xs bg-success/5 border border-success/20 rounded-sm text-xs text-success font-medium">{sandboxMsg}</div>
        )}

        <div className="flex gap-sm flex-wrap">
          {(['free_tier', 'growth_tier', 'scale_tier'] as const).map((tier) => (
            <button
              key={tier}
              id={`sandbox-${tier}`}
              onClick={async () => {
                setSandboxLoading(tier);
                setSandboxMsg('');
                try {
                  const res = await simulateSubscriptionAction(tier);
                  if (res.success) {
                    setSandboxMsg(`✅ Switched to ${tier}. Reloading...`);
                    setTimeout(() => window.location.reload(), 1200);
                  } else {
                    setSandboxMsg(`❌ Failed: ${'error' in res ? res.error : 'Unknown error'}`);
                  }
                } catch (e) {
                  setSandboxMsg(`❌ ${e instanceof Error ? e.message : 'Error'}`);
                } finally {
                  setSandboxLoading(null);
                }
              }}
              disabled={sandboxLoading !== null || activeRole === tier}
              className={`h-9 px-md rounded-sm font-body-sm-strong text-xs flex items-center gap-xs transition-colors border ${
                activeRole === tier
                  ? 'bg-canvas-soft-2 text-mute border-hairline cursor-default'
                  : 'bg-canvas border-warning-deep/40 text-warning-deep hover:bg-warning-deep/10'
              }`}
            >
              {sandboxLoading === tier ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
              {tier === 'free_tier' ? '🆓 Free Tier' : tier === 'growth_tier' ? '⚡ Growth Tier' : '🏢 Scale Tier'}
              {activeRole === tier && ' (Active)'}
            </button>
          ))}
        </div>
      </div>

    </div>
  );
}
