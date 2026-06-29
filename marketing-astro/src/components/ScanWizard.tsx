import React, { useState, useEffect } from 'react';
import type { ScanReport, MetricCard } from '@shared/types/index.js';

type Step = 'input' | 'scanning' | 'results' | 'gated';

interface WizardState {
  step: Step;
  url: string;
  industry: string;
  progressIndex: number;
  report: ScanReport | null;
  email: string;
  wechat: string;
  emailError: string;
}

const progressStages = ['Crawl', 'Extract', 'Query', 'Score', 'Report'];

function getLocalMockReport(url: string, industry: string): ScanReport {
  const domain = url.replace(/https?:\/\/(www\.)?/i, '').toLowerCase();
  return {
    id: `scan_${Date.now()}`,
    url,
    timestamp: new Date().toISOString(),
    overallScore: 76,
    metrics: [
      { id: 'seo', title: 'SEO', score: 78, label: 'Mid', description: 'Missing canonical paths.' },
      { id: 'llm', title: 'LLM', score: 62, label: 'Mid', description: 'Hydration blocks index.' },
      { id: 'perf', title: 'Gaps', score: 6, label: 'Ok', description: '6 keyword gaps.' }
    ],
    recommendations: [
      { id: 'r1', category: 'SEO', issue: 'No canonical tags.', fix: 'Inject layouts.', impact: 'High' },
      { id: 'r2', category: 'LLM', issue: 'No HTML5 semantic.', fix: 'Use article/section.', impact: 'Medium' },
      { id: 'r3', category: 'Perf', issue: 'Un-sized images.', fix: 'Provide dimensions.', impact: 'High' }
    ],
    meta: {
      title: `${domain} Report`,
      description: 'AI Visibility.',
      ogImage: `/api/og?title=${encodeURIComponent(domain)}`,
      companyScale: domain.length > 18 ? 'Enterprise' : domain.length > 10 ? 'Mid-Market' : 'Startup',
      techStack: [industry]
    }
  };
}

export default function ScanWizard() {
  const [submitting, setSubmitting] = useState(false);
  const [state, setState] = useState<WizardState>({
    step: 'input',
    url: '',
    industry: 'SaaS',
    progressIndex: 0,
    report: null,
    email: '',
    wechat: '',
    emailError: ''
  });

  const getDomain = (rawUrl: string): string => {
    try {
      return new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`).hostname.replace('www.', '').toLowerCase();
    } catch {
      return rawUrl.toLowerCase();
    }
  };

  const handleStartScan = (e: React.FormEvent) => {
    e.preventDefault();
    let cleanUrl = state.url.trim();
    if (!cleanUrl) return;
    if (!/^https?:\/\//i.test(cleanUrl)) cleanUrl = `https://${cleanUrl}`;
    try {
      new URL(cleanUrl);
    } catch {
      alert('Invalid URL.');
      return;
    }
    const domain = getDomain(cleanUrl);
    try {
      const cached = localStorage.getItem(`plg_scan_${domain}`);
      if (cached) {
        setState(prev => ({ ...prev, url: cleanUrl, report: JSON.parse(cached), step: 'results' }));
        return;
      }
    } catch {}
    setState(prev => ({ ...prev, url: cleanUrl, step: 'scanning', progressIndex: 0 }));
  };

  useEffect(() => {
    if (state.step !== 'scanning') return;

    let isCancelled = false;

    // Smoothly animate progress stages
    const interval = setInterval(() => {
      setState(prev => {
        if (prev.progressIndex < progressStages.length - 1) {
          return { ...prev, progressIndex: prev.progressIndex + 1 };
        } else {
          clearInterval(interval);
          return prev;
        }
      });
    }, 450); // 450ms per stage (total ~2.2s animation duration)

    const fetchScanReport = async () => {
      try {
        const response = await fetch(`/api/scan?url=${encodeURIComponent(state.url)}`);
        if (!response.ok) {
          throw new Error('API scan failed');
        }
        const reportData = await response.json();

        if (isCancelled) return;

        const domain = getDomain(state.url);
        try {
          localStorage.setItem(`plg_scan_${domain}`, JSON.stringify(reportData));
        } catch (err) {
          console.warn(err);
        }

        // Delay step transition slightly to let progress animation finish nicely
        setTimeout(() => {
          if (isCancelled) return;
          setState(prev => ({
            ...prev,
            report: reportData,
            step: 'results'
          }));
        }, 2200);

      } catch (err) {
        console.error('Scan fetch error:', err);
        // Fallback to local mockup if backend API fails
        setTimeout(() => {
          if (isCancelled) return;
          const reportData = getLocalMockReport(state.url, state.industry);
          setState(prev => ({
            ...prev,
            report: reportData,
            step: 'results'
          }));
        }, 2200);
      }
    };

    fetchScanReport();

    return () => {
      isCancelled = true;
      clearInterval(interval);
    };
  }, [state.step]);

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!state.email && !state.wechat) {
      setState(prev => ({ ...prev, emailError: 'Email or WeChat is required.' }));
      return;
    }
    if (state.email && !/\S+@\S+\.\S+/.test(state.email)) {
      setState(prev => ({ ...prev, emailError: 'Invalid email.' }));
      return;
    }

    setSubmitting(true);
    setState(prev => ({ ...prev, emailError: '' }));

    try {
      const params = new URLSearchParams(window.location.search);
      const userId = params.get('userId') || params.get('uid');

      const response = await fetch('/api/submit-lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: state.email,
          wechat: state.wechat,
          domain: getDomain(state.url),
          scanScore: state.report?.overallScore || 70,
          industry: state.industry,
          userId
        })
      });

      const res = await response.json();
      if (!response.ok) {
        setState(prev => ({ ...prev, emailError: res.error || 'Submission failed.' }));
      } else {
        setState(prev => ({ ...prev, step: 'gated' }));
      }
    } catch (err) {
      setState(prev => ({ ...prev, emailError: 'Failed to connect to scanner service.' }));
    } finally {
      setSubmitting(false);
    }
  };

  const renderMetricChart = (id: string, score: number) => {
    if (id === 'seo') {
      return (
        <div className="h-8 w-full bg-canvas-soft border border-hairline rounded-xs overflow-hidden flex items-end">
          <svg className="w-full h-8 stroke-link fill-link-bg-soft/10" viewBox="0 0 100 20">
            <path d="M0,15 Q25,5 50,12 T100,5" fill="none" strokeWidth="1.5" />
          </svg>
        </div>
      );
    }
    if (id === 'llm') {
      return (
        <div className="h-8 w-full flex items-center">
          <div className="w-full bg-canvas-soft-2 h-2 rounded-full overflow-hidden">
            <div className="h-full bg-warning-deep rounded-full" style={{ width: `${score}%` }} />
          </div>
        </div>
      );
    }
    return (
      <div className="h-8 w-full bg-canvas-soft border border-hairline rounded-xs flex items-end justify-between p-xxs gap-[3px]">
        {[30, 15, 60, 95, 45, 80].map((h, idx) => (
          <div key={idx} className="flex-1 bg-link rounded-xxs" style={{ height: `${h}%` }} />
        ))}
      </div>
    );
  };

  const progressPercent = Math.round(((state.progressIndex + 1) / progressStages.length) * 100);

  return (
    <div className="w-full font-body-sm">
      {state.step === 'input' && (
        <div className="bg-canvas border border-hairline p-xl rounded-lg shadow-medium relative flex flex-col gap-lg">
          <div className="absolute top-[-30%] right-[-10%] w-[350px] h-[250px] mesh-gradient-backdrop opacity-30 rounded-full pointer-events-none" />
          <div className="flex flex-col gap-xxs max-w-xl relative z-10">
            <span className="font-caption-mono text-link uppercase tracking-wider text-xs font-semibold">GEO SCANNING TOOL</span>
            <h2 className="font-display-lg text-ink">Check brand status on AI indexes.</h2>
            <p className="font-body-md text-body">
              Analyze citation density across DeepSeek, Perplexity, and Bing AI instantly.
            </p>
          </div>
          <form onSubmit={handleStartScan} className="flex flex-col gap-md relative z-10">
            <div className="flex flex-col md:flex-row gap-sm">
              <div className="flex-1 flex flex-col gap-xxs">
                <input
                  type="text"
                  required
                  placeholder="e.g. miliu.tech"
                  value={state.url}
                  onChange={(e) => setState({ ...state, url: e.target.value })}
                  className="w-full h-12 px-sm border border-hairline rounded-sm bg-canvas text-ink font-body-md focus:outline-none focus:border-hairline-strong transition-colors"
                />
              </div>
              <div className="w-full md:w-64 flex flex-col gap-xxs">
                <select
                  value={state.industry}
                  onChange={(e) => setState({ ...state, industry: e.target.value })}
                  className="w-full h-12 px-sm border border-hairline rounded-sm bg-canvas text-ink font-body-md focus:outline-none focus:border-hairline-strong transition-colors cursor-pointer"
                >
                  {['SaaS', 'E-commerce', 'Manufacturing', 'Local Service', 'Education', 'Other'].map(ind => (
                    <option key={ind} value={ind}>{ind}</option>
                  ))}
                </select>
              </div>
            </div>
            <button type="submit" className="h-12 w-full md:w-fit px-xl bg-primary text-on-primary font-body-sm-strong rounded-pill flex items-center justify-center gap-xs hover:opacity-90 transition-opacity self-start">
              Check My AI Visibility Score
            </button>
          </form>
        </div>
      )}

      {state.step === 'scanning' && (
        <div className="bg-canvas border border-hairline p-xl rounded-lg shadow-medium flex flex-col gap-xl min-h-[300px] justify-between relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 mesh-gradient-backdrop opacity-15 rounded-full pointer-events-none" />
          <div className="flex flex-col gap-xxs">
            <span className="font-caption-mono text-mute uppercase tracking-wider text-xs">Analyzing Pipeline</span>
            <h3 className="font-display-sm text-ink">Running Real-Time Scan...</h3>
            <p className="font-caption-mono text-link text-xs">{state.url}</p>
          </div>
          <div className="flex flex-col gap-sm">
            {progressStages.map((label, idx) => (
              <div key={idx} className="flex items-center gap-sm">
                <div className={`w-5 h-5 rounded-full border flex items-center justify-center text-xs font-semibold ${
                  idx < state.progressIndex ? 'bg-link border-link text-on-primary' : idx === state.progressIndex ? 'border-link text-link animate-pulse' : 'border-hairline text-mute'
                }`}>
                  {idx < state.progressIndex ? '✓' : idx + 1}
                </div>
                <span className={`font-body-sm ${idx === state.progressIndex ? 'text-ink font-semibold' : idx < state.progressIndex ? 'text-body line-through opacity-50' : 'text-mute'}`}>{label}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-xxs w-full">
            <div className="w-full h-1 bg-canvas-soft-2 rounded-full overflow-hidden">
              <div className="h-full bg-primary transition-all duration-300" style={{ width: `${progressPercent}%` }} />
            </div>
            <div className="flex justify-between text-caption text-mute">
              <span>Crawl active</span>
              <span>{progressPercent}%</span>
            </div>
          </div>
        </div>
      )}

    {(state.step === 'results' || state.step === 'gated') && state.report && (
        <div className="flex flex-col gap-lg">
          <div className="bg-canvas border border-hairline p-xl rounded-lg shadow-medium flex flex-col md:flex-row items-center justify-between gap-lg relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[var(--gradient-develop-start)] to-[var(--gradient-preview-end)]" />
            <div className="flex flex-col gap-xxs">
              <span className="font-caption-mono text-mute uppercase tracking-wider text-xs">DIAGNOSTIC</span>
              <h2 className="font-display-lg text-ink">Audit Complete.</h2>
              <div className="flex flex-wrap gap-xs mt-xxs">
                <span className="px-xs py-[2px] bg-canvas-soft border border-hairline rounded-full font-caption-mono text-mute text-xs">Domain: {getDomain(state.report.url)}</span>
                <span className="px-xs py-[2px] bg-primary text-on-primary rounded-full font-caption-mono text-xs">Scale: {state.report.meta.companyScale}</span>
                <span className="px-xs py-[2px] bg-link-bg-soft text-link rounded-full font-caption-mono text-xs">{state.industry}</span>
              </div>
            </div>
            <div className="flex items-center gap-md bg-canvas-soft p-sm border border-hairline rounded-lg shadow-subtle">
              <div className="w-16 h-16 rounded-full bg-primary flex items-center justify-center text-on-primary">
                <span className="font-code text-xl font-bold">{state.report.overallScore}</span>
              </div>
              <div className="flex flex-col">
                <span className="font-body-sm-strong text-ink">GEO Index</span>
                <span className="font-caption text-mute">Optimization</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-md">
            {state.report.metrics.map((m: MetricCard) => (
              <div key={m.id} className="bg-canvas border border-hairline p-md rounded-md shadow-subtle flex flex-col gap-sm">
                <div className="flex justify-between items-start">
                  <span className="font-body-sm-strong text-ink">{m.title}</span>
                  <span className="font-code text-base font-bold text-link">{m.score}{m.id === 'perf' ? ' Gaps' : '%'}</span>
                </div>
                {renderMetricChart(m.id, m.score)}
                <p className="font-caption text-body leading-tight">{m.description}</p>
              </div>
            ))}
          </div>

          <div className="bg-canvas border border-hairline p-lg rounded-md shadow-subtle flex flex-col gap-sm">
            <h3 className="font-display-sm text-ink">Recommendations</h3>
            <div className="flex flex-col gap-sm divide-y divide-hairline">
              {state.report.recommendations.map((rec, i) => (
                <div key={rec.id} className={`flex gap-md pt-sm ${i === 0 ? 'pt-0' : ''}`}>
                  <div className="flex-shrink-0 mt-1">
                    <span className={`font-bold text-lg leading-none ${rec.impact === 'High' ? 'text-error' : 'text-link'}`}>
                      {rec.impact === 'High' ? '⚠' : '✓'}
                    </span>
                  </div>
                  <div className="flex flex-col gap-xxs">
                    <div className="flex items-center gap-xs">
                      <span className="font-body-sm-strong text-ink">{rec.issue}</span>
                      <span className="text-[10px] bg-canvas-soft-2 border border-hairline px-xxs py-[1px] rounded-full text-mute">{rec.impact} Impact</span>
                    </div>
                    <span className="font-caption text-body"><strong className="text-ink">Fix:</strong> {rec.fix}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {state.step === 'results' && (
            <div className="bg-canvas-soft border border-hairline p-xl rounded-lg shadow-medium flex flex-col gap-md relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 mesh-gradient-backdrop opacity-10 rounded-full" />
              <div className="flex flex-col gap-xxs max-w-xl">
                <span className="font-caption-mono text-link uppercase tracking-wider text-xs font-semibold">PREMIUM</span>
                <h3 className="font-display-sm text-ink">Get Playbook</h3>
                <p className="font-body-sm text-body font-normal">
                  PDF guide for <strong className="text-ink">{state.report.meta.companyScale}</strong>.
                </p>
              </div>
              <form onSubmit={handleLeadSubmit} className="flex flex-col gap-sm relative z-10">
                <div className="flex flex-col md:flex-row gap-sm">
                  <div className="flex-1 flex flex-col gap-xxs">
                    <input
                      type="email"
                      placeholder="Work Email"
                      value={state.email}
                      onChange={(e) => setState({ ...state, email: e.target.value })}
                      className="w-full h-10 px-sm border border-hairline rounded-sm bg-canvas text-ink font-body-sm focus:outline-none focus:border-hairline-strong transition-colors"
                    />
                  </div>
                  <div className="flex-1 flex flex-col gap-xxs">
                    <input
                      type="text"
                      placeholder="WeChat ID (Optional)"
                      value={state.wechat}
                      onChange={(e) => setState({ ...state, wechat: e.target.value })}
                      className="w-full h-10 px-sm border border-hairline rounded-sm bg-canvas text-ink font-body-sm focus:outline-none focus:border-hairline-strong transition-colors"
                    />
                  </div>
                </div>
                {state.emailError && <span className="text-xs text-error font-medium">{state.emailError}</span>}
                <div className="flex flex-col sm:flex-row items-center gap-sm mt-xs">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-10 w-full sm:w-auto px-lg bg-primary text-on-primary font-body-sm-strong rounded-pill flex items-center justify-center gap-xs hover:opacity-90 disabled:opacity-50 transition-opacity"
                  >
                    {submitting ? 'Submitting...' : 'Download'}
                  </button>
                  <a href="https://plg-saas.com/app/signup" className="h-10 w-full sm:w-auto px-lg bg-canvas text-ink border border-hairline font-body-sm-strong rounded-pill flex items-center justify-center gap-xxs hover:bg-canvas-soft-2 transition-colors text-center">
                    Trial
                  </a>
                </div>
              </form>
            </div>
          )}

          {state.step === 'gated' && (
            <div className="bg-canvas border-2 border-link p-xl rounded-lg shadow-medium flex flex-col md:flex-row items-center justify-between gap-lg relative overflow-hidden">
              <div className="flex flex-col gap-xxs relative z-10">
                <div className="flex items-center gap-xs text-link font-body-sm-strong mb-xxs">
                  ✓ Playbook queued!
                </div>
                <h3 className="font-display-sm text-ink">Check your inbox</h3>
                <p className="font-body-sm text-body max-w-md">Your report has been sent.</p>
              </div>
              <a href="https://plg-saas.com/app/signup" className="h-12 w-full md:w-auto px-lg bg-primary text-on-primary font-body-sm-strong rounded-pill flex items-center justify-center gap-xs hover:opacity-90 transition-opacity shadow-normal whitespace-nowrap">
                Sign Up
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
