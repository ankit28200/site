'use client';

import React, { useState } from 'react';
import { ingestSourcesAction, deployAgentAction, queryAgentPreviewAction } from './actions';
import { ShieldAlert, Send, CheckCircle, ArrowRight, ArrowLeft, Trash2, ExternalLink } from 'lucide-react';

interface WizardProps {
  userRole: string;
}

interface IngestedSource {
  type: 'url' | 'text';
  label: string;
  chunks: number;
}

export default function AgentBuilderWizard({ userRole }: WizardProps) {
  const [step, setStep] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  // Step 1: Ingest Sources States
  const [ingestTab, setIngestTab] = useState<'url' | 'text'>('url');
  const [urlInput, setUrlInput] = useState<string>('');
  const [textPaste, setTextPaste] = useState<string>('');
  const [sources, setSources] = useState<IngestedSource[]>([]);
  const [kbId, setKbId] = useState<string>('');
  const [totalChunks, setTotalChunks] = useState<number>(0);

  // Step 2: Agent Configuration States
  const [agentName, setAgentName] = useState<string>('');
  const [welcomeMsg, setWelcomeMsg] = useState<string>('Hello! How can I assist you?');
  const [systemPrompt, setSystemPrompt] = useState<string>('');
  const [platforms, setPlatforms] = useState<Record<string, boolean>>({
    chatgpt: false,
    perplexity: false,
    gemini: false,
    doubao: false,
    wenxin: false
  });

  // Test Query Chat State
  const [testQuery, setTestQuery] = useState<string>('');
  const [messages, setMessages] = useState<{ role: 'user' | 'agent'; text: string }[]>([]);
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);

  // Step 3: Deployment Result States
  const [deployments, setDeployments] = useState<{ platform: string; url: string; deployId: string }[]>([]);

  // Tier Limits helpers - Free tier is generous to let users love the product first
  const maxChunks = userRole === 'free_tier' ? 100 : userRole === 'growth_tier' ? 1000 : 99999;
  
  const isPlatformLocked = (platform: string): boolean => {
    if (platform === 'doubao' || platform === 'wenxin') {
      if (userRole === 'scale_tier') return false;
      return true;
    }
    return false;
  };

  const handleIngest = async () => {
    setLoading(true);
    setError('');
    
    const payload = {
      urlSources: ingestTab === 'url' ? urlInput.split('\n').map(u => u.trim()).filter(Boolean) : [],
      rawTextPaste: ingestTab === 'text' ? textPaste : undefined,
      locale: 'en' as const
    };

    try {
      const res = await ingestSourcesAction(payload);
      if (!res.success) {
        setError(res.error || 'Ingestion failed.');
      } else {
        setKbId(res.knowledgeBaseId || '');
        const chunksCount = res.chunksCreated || 0;
        setTotalChunks(prev => prev + chunksCount);
        
        const sourceLabel = ingestTab === 'url' ? payload.urlSources.join(', ') : `Paste text (${textPaste.substring(0, 30)}...)`;
        setSources(prev => [...prev, { type: ingestTab, label: sourceLabel, chunks: chunksCount }]);
        
        setUrlInput('');
        setTextPaste('');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Server action error.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendTestQuery = async () => {
    if (!testQuery.trim() || !kbId) return;
    setPreviewLoading(true);
    const userMsg = testQuery;
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setTestQuery('');

    try {
      const res = await queryAgentPreviewAction(kbId, userMsg, 'en');
      if (res.success) {
        setMessages(prev => [...prev, { role: 'agent', text: res.answer || '' }]);
      } else {
        setMessages(prev => [...prev, { role: 'agent', text: `Error: ${res.error}` }]);
      }
    } catch (err: unknown) {
      setMessages(prev => [...prev, { role: 'agent', text: `Failed to connect: ${err instanceof Error ? err.message : 'Unknown error'}` }]);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDeploy = async () => {
    setLoading(true);
    setError('');
    
    const activePlatforms = Object.keys(platforms).filter(k => platforms[k]) as ('chatgpt' | 'perplexity' | 'gemini' | 'doubao' | 'wenxin')[];
    if (activePlatforms.length === 0) {
      setError('Please select at least one platform to deploy.');
      setLoading(false);
      return;
    }

    const payload = {
      name: agentName || 'Custom SEO Assistant',
      description: systemPrompt || 'Custom visibility search agent',
      kbId,
      platforms: activePlatforms,
      customCname: userRole === 'scale_tier' ? `agent-${kbId}.yourdomain.com` : undefined
    };

    try {
      const res = await deployAgentAction(payload);
      if (!res.success) {
        setError(res.error || 'Deployment failed.');
      } else {
        setDeployments(res.deployments || []);
        setStep(3);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Server action deployment failure.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSource = (index: number) => {
    const target = sources[index];
    setTotalChunks(prev => Math.max(0, prev - target.chunks));
    setSources(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="flex flex-col gap-lg">
      
      {/* Wizard Progress Steps Indicator */}
      <div className="flex items-center gap-xs border border-hairline p-sm bg-canvas rounded-md">
        <span className={`px-sm py-xxs rounded-full text-xs font-semibold ${step >= 1 ? 'bg-primary text-on-primary' : 'bg-canvas-soft text-mute'}`}>1. Add Sources</span>
        <ArrowRight className="w-4 h-4 text-mute" />
        <span className={`px-sm py-xxs rounded-full text-xs font-semibold ${step >= 2 ? 'bg-primary text-on-primary' : 'bg-canvas-soft text-mute'}`}>2. Configure Agent</span>
        <ArrowRight className="w-4 h-4 text-mute" />
        <span className={`px-sm py-xxs rounded-full text-xs font-semibold ${step >= 3 ? 'bg-primary text-on-primary' : 'bg-canvas-soft text-mute'}`}>3. Review & Deploy</span>
      </div>

      {error && (
        <div className="p-sm bg-error/5 border border-error/20 rounded-sm text-xs text-error font-medium">
          {error}
        </div>
      )}

      {/* STEP 1: ADD KNOWLEDGE SOURCES */}
      {step === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-lg">
          <div className="lg:col-span-7 flex flex-col gap-md">
            <div className="bg-canvas border border-hairline p-lg rounded-md shadow-subtle flex flex-col gap-sm">
              <h3 className="font-display-sm text-ink">Ingest Data</h3>
              
              {/* Tab Selector */}
              <div className="flex gap-xs border-b border-hairline pb-xs">
                <button
                  onClick={() => setIngestTab('url')}
                  className={`px-sm py-xxs font-body-sm-strong border-b-2 transition-colors ${
                    ingestTab === 'url' ? 'border-primary text-ink' : 'border-transparent text-body hover:text-ink'
                  }`}
                >
                  Crawl URL List
                </button>
                <button
                  onClick={() => setIngestTab('text')}
                  className={`px-sm py-xxs font-body-sm-strong border-b-2 transition-colors ${
                    ingestTab === 'text' ? 'border-primary text-ink' : 'border-transparent text-body hover:text-ink'
                  }`}
                >
                  Raw Markdown / Text Paste
                </button>
              </div>

              {ingestTab === 'url' && (
                <div className="flex flex-col gap-xs">
                  <label className="font-caption-mono text-body text-[10px] uppercase">URL Batch (One per line)</label>
                  <textarea
                    rows={4}
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://example.com/docs&#10;https://example.com/about"
                    className="w-full p-sm border border-hairline rounded-sm bg-canvas text-ink font-body-sm focus:outline-none focus:border-hairline-strong transition-colors"
                  />
                  <span className="text-[10px] text-mute font-caption">
                    {userRole === 'free_tier' ? 'Free: batch max 3 URLs. Upgrade for unlimited.' : userRole === 'growth_tier' ? 'Batch max 10 URLs, total 50' : 'Unlimited URLs'}
                  </span>
                </div>
              )}

              {ingestTab === 'text' && (
                <div className="flex flex-col gap-xs">
                  <label className="font-caption-mono text-body text-[10px] uppercase">Markdown Paste Content</label>
                  <textarea
                    rows={6}
                    value={textPaste}
                    onChange={(e) => setTextPaste(e.target.value)}
                    placeholder="# Product Overview&#10;Enter descriptive specs here..."
                    className="w-full p-sm border border-hairline rounded-sm bg-canvas text-ink font-body-sm focus:outline-none focus:border-hairline-strong transition-colors"
                  />
                </div>
              )}

              <button
                onClick={handleIngest}
                disabled={loading || (ingestTab === 'url' ? !urlInput.trim() : !textPaste.trim())}
                className="h-10 bg-primary text-on-primary font-body-sm-strong rounded-pill flex items-center justify-center hover:opacity-90 transition-opacity disabled:opacity-50 mt-xs"
              >
                {loading ? 'Processing ingestion...' : 'Ingest and Chunk Source'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-md">
            {/* Storage Progress stats */}
            <div className="bg-canvas border border-hairline p-lg rounded-md shadow-subtle flex flex-col gap-sm">
              <h3 className="font-display-sm text-ink">Workspace Limits</h3>
              
              <div className="flex flex-col gap-xxs">
                <div className="flex justify-between font-body-sm text-body text-xs">
                  <span>Chunks Vectorized:</span>
                  <span>{totalChunks} / {maxChunks === 99999 ? 'Unlimited' : maxChunks} chunks</span>
                </div>
                <div className="w-full bg-canvas-soft-2 h-2 rounded-full overflow-hidden">
                  <div 
                    className="bg-primary h-full transition-all duration-300"
                    style={{ width: `${Math.min(100, (totalChunks / (maxChunks === 99999 ? 10000 : maxChunks)) * 100)}%` }}
                  />
                </div>
              </div>

              <div className="flex justify-between text-xs text-mute font-caption">
                <span>Sources Active: {sources.length}</span>
                <span>Tier: <strong className="text-link uppercase font-caption-mono">{userRole}</strong></span>
              </div>
            </div>

            {/* Ingested Sources Table */}
            <div className="bg-canvas border border-hairline p-lg rounded-md shadow-subtle flex flex-col gap-sm flex-grow">
              <h4 className="font-body-sm-strong text-ink">Source Manager</h4>
              {sources.length === 0 ? (
                <span className="font-body-sm text-mute text-center py-md border border-dashed border-hairline rounded-sm">No knowledge assets imported yet.</span>
              ) : (
                <div className="flex flex-col gap-xs overflow-y-auto max-h-[250px]">
                  {sources.map((src, index) => (
                    <div key={index} className="flex justify-between items-center bg-canvas-soft border border-hairline p-sm rounded-sm">
                      <div className="flex flex-col gap-xxs max-w-[80%]">
                        <span className="font-body-sm text-ink truncate font-semibold">{src.label}</span>
                        <span className="text-[10px] text-mute uppercase font-caption-mono">{src.type} • {src.chunks} chunks</span>
                      </div>
                      <button 
                        onClick={() => handleDeleteSource(index)}
                        className="text-body hover:text-error p-xs rounded-sm transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {sources.length > 0 && (
              <button
                onClick={() => setStep(2)}
                className="h-10 bg-canvas border border-hairline hover:bg-canvas-soft-2 font-body-sm-strong text-ink rounded-pill flex items-center justify-center gap-xs transition-colors"
              >
                Configure Agent Settings
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* STEP 2: CONFIGURE AGENT & PREVIEW */}
      {step === 2 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-lg">
          <div className="lg:col-span-7 flex flex-col gap-md">
            <div className="bg-canvas border border-hairline p-lg rounded-md shadow-subtle flex flex-col gap-sm">
              <h3 className="font-display-sm text-ink">Agent Meta Properties</h3>
              
              <div className="flex flex-col gap-xs">
                <label className="font-caption-mono text-body text-[10px] uppercase">Agent Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Acme Support Bot"
                  value={agentName}
                  onChange={(e) => setAgentName(e.target.value)}
                  className="w-full h-10 px-sm border border-hairline rounded-sm bg-canvas text-ink font-body-sm focus:outline-none focus:border-hairline-strong transition-colors"
                />
              </div>

              <div className="flex flex-col gap-xs">
                <label className="font-caption-mono text-body text-[10px] uppercase">Welcome Message</label>
                <input
                  type="text"
                  value={welcomeMsg}
                  onChange={(e) => setWelcomeMsg(e.target.value)}
                  className="w-full h-10 px-sm border border-hairline rounded-sm bg-canvas text-ink font-body-sm focus:outline-none focus:border-hairline-strong transition-colors"
                />
              </div>

              <div className="flex flex-col gap-xs">
                <label className="font-caption-mono text-body text-[10px] uppercase">System Instruction Prompt Base</label>
                <textarea
                  rows={4}
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  placeholder="You are a helpful assistant for Acme..."
                  className="w-full p-sm border border-hairline rounded-sm bg-canvas text-ink font-body-sm focus:outline-none focus:border-hairline-strong transition-colors"
                />
              </div>
            </div>

            {/* Target Platforms Deployment Checks */}
            <div className="bg-canvas border border-hairline p-lg rounded-md shadow-subtle flex flex-col gap-sm">
              <h3 className="font-display-sm text-ink">Deploy Targets</h3>
              
              <div className="flex flex-col gap-sm border-t border-hairline pt-sm">
                {Object.keys(platforms).map((plat) => {
                  const locked = isPlatformLocked(plat);
                  return (
                    <div key={plat} className={`flex justify-between items-center p-sm border rounded-sm ${
                      locked ? 'border-hairline/60 bg-canvas-soft-2/50 opacity-60' : 'border-hairline bg-canvas'
                    }`}>
                      <label className="flex items-center gap-sm cursor-pointer select-none">
                        <input
                          type="checkbox"
                          disabled={locked}
                          checked={platforms[plat]}
                          onChange={(e) => setPlatforms(prev => ({ ...prev, [plat]: e.target.checked }))}
                          className="w-4 h-4 cursor-pointer accent-primary"
                        />
                        <span className="font-body-sm-strong text-ink uppercase font-semibold">{plat}</span>
                      </label>
                      
                      {locked && (
                        <div className="flex items-center gap-xs font-caption text-mute text-right text-xs">
                          <ShieldAlert className="w-3.5 h-3.5 text-warning-deep" />
                          <span>Requires upgrade.</span>
                          <a href="/dashboard/billing" className="text-link underline">Upgrade Tier</a>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-between gap-sm mt-xs">
              <button
                onClick={() => setStep(1)}
                className="h-10 px-xl bg-canvas border border-hairline hover:bg-canvas-soft-2 font-body-sm-strong text-ink rounded-pill flex items-center justify-center gap-xs transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Sources
              </button>
              
              <button
                onClick={handleDeploy}
                disabled={loading || !agentName.trim()}
                className="h-10 px-xl bg-primary text-on-primary font-body-sm-strong rounded-pill flex items-center justify-center hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {loading ? 'Connecting integrations...' : 'Deploy Agent'}
              </button>
            </div>
          </div>

          {/* Right Column: Live query preview chatbot */}
          <div className="lg:col-span-5 flex flex-col gap-md">
            <div className="bg-canvas border border-hairline rounded-md shadow-subtle h-[420px] flex flex-col overflow-hidden">
              <div className="bg-canvas-soft border-b border-hairline px-md py-sm flex justify-between items-center">
                <span className="font-caption-mono text-ink text-xs font-semibold">LIVE RAG WIDGET PREVIEW</span>
                <span className="w-2 h-2 rounded-full bg-success" />
              </div>
              
              {/* Chat bubbles container */}
              <div className="flex-grow p-md flex flex-col gap-sm overflow-y-auto bg-canvas-soft-2/50 relative">
                <div className="p-sm bg-canvas border border-hairline rounded-md self-start text-xs text-ink max-w-[80%] shadow-subtle">
                  {welcomeMsg}
                </div>

                {messages.map((msg, index) => (
                  <div 
                    key={index}
                    className={`p-sm rounded-md text-xs max-w-[80%] shadow-subtle ${
                      msg.role === 'user'
                        ? 'bg-primary text-on-primary self-end'
                        : 'bg-canvas border border-hairline text-ink self-start'
                    }`}
                  >
                    {msg.text}
                  </div>
                ))}

                {previewLoading && (
                  <span className="text-[10px] text-mute font-caption italic">Querying RAG vectors...</span>
                )}
              </div>

              {/* Chat input controls */}
              <div className="flex gap-xs items-center bg-canvas border-t border-hairline p-sm">
                <input
                  type="text"
                  placeholder="Ask agent knowledge base..."
                  value={testQuery}
                  onChange={(e) => setTestQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendTestQuery()}
                  className="flex-grow bg-transparent text-xs outline-none px-xs text-ink"
                />
                <button
                  onClick={handleSendTestQuery}
                  disabled={previewLoading || !testQuery.trim()}
                  className="h-8 px-sm bg-primary text-on-primary text-xs rounded-sm hover:opacity-90 disabled:opacity-50 transition-opacity"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: DEPLOYMENT SUCCESS RESULTS */}
      {step === 3 && (
        <div className="max-w-[700px] mx-auto w-full bg-canvas border border-hairline p-xl rounded-lg shadow-large flex flex-col gap-lg items-center text-center">
          <div className="w-12 h-12 rounded-full bg-success/10 flex items-center justify-center text-success mb-xs">
            <CheckCircle className="w-6 h-6" />
          </div>

          <div className="flex flex-col gap-xxs">
            <span className="font-caption-mono text-link uppercase tracking-wider text-xs font-semibold">DEPLOYMENT COMPLETED</span>
            <h2 className="font-display-lg text-ink font-semibold">Agent successfully deployed!</h2>
            <p className="font-body-sm text-body">
              Integrations has loaded the prompt schemas successfully. Share public share links with your customers.
            </p>
          </div>

          {/* Deployment list */}
          <div className="flex flex-col gap-sm w-full border-t border-b border-hairline py-lg my-xs text-left font-body-sm">
            {deployments.map((dep, idx) => (
              <div key={idx} className="flex justify-between items-center bg-canvas-soft border border-hairline p-sm rounded-sm">
                <div className="flex flex-col gap-xxs">
                  <span className="font-body-sm-strong text-ink uppercase font-semibold">{dep.platform}</span>
                  <span className="text-[10px] text-mute uppercase font-caption-mono">Deploy ID: {dep.deployId}</span>
                </div>
                
                <a
                  href={dep.url}
                  target="_blank"
                  rel="noreferrer"
                  className="h-8 px-sm bg-canvas border border-hairline hover:bg-canvas-soft-2 font-body-sm-strong text-ink rounded-sm flex items-center gap-xxs text-xs transition-colors"
                >
                  Launch Integration
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            ))}
          </div>

          <div className="flex gap-sm w-full">
            <a 
              href="/dashboard/agents" 
              className="h-11 flex-1 bg-primary text-on-primary font-body-sm-strong rounded-pill flex items-center justify-center hover:opacity-90 transition-opacity"
            >
              Go to Deployed Agents List
            </a>
            
            <button
              onClick={() => {
                setStep(1);
                setSources([]);
                setTotalChunks(0);
                setAgentName('');
                setSystemPrompt('');
                setMessages([]);
                setPlatforms({
                  chatgpt: false,
                  perplexity: false,
                  gemini: false,
                  doubao: false,
                  wenxin: false
                });
              }}
              className="h-11 flex-1 bg-canvas border border-hairline text-ink font-body-sm-strong rounded-pill flex items-center justify-center hover:bg-canvas-soft-2 transition-colors"
            >
              Build Another Agent
            </button>
          </div>
        </div>
      )}
      
    </div>
  );
}
