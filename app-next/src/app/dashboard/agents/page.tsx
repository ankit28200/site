import React from 'react';
import { Metadata } from 'next';
import { getDeployedAgentsAction, deleteAgentAction } from '../agent-builder/actions';
import { ExternalLink, Trash2, ShieldCheck, Activity } from 'lucide-react';
import { revalidatePath } from 'next/cache';

export const metadata: Metadata = {
  title: 'Deployed Agents - SiteGPT',
};

export default async function DeployedAgentsPage() {
  const agents = await getDeployedAgentsAction();

  // Server Action for deleting
  async function handleDelete(formData: FormData) {
    'use server';
    const id = formData.get('agentId') as string;
    if (id) {
      await deleteAgentAction(id);
      revalidatePath('/dashboard/agents');
    }
  }

  return (
    <div className="flex flex-col gap-lg">
      <header className="border-b border-hairline pb-md flex justify-between items-center">
        <div className="flex flex-col">
          <h1 className="font-display-lg text-ink font-semibold">Deployed Agents.</h1>
          <p className="font-body-sm text-body">Manage platform deployments, CNAME mappings, and vector configurations.</p>
        </div>
      </header>

      {agents.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-xl bg-canvas border border-hairline border-dashed rounded-md text-center gap-sm">
          <Activity className="w-10 h-10 text-body animate-pulse" />
          <div className="flex flex-col gap-xxs">
            <h3 className="font-body-sm-strong text-ink font-semibold">No active agents found</h3>
            <span className="font-body-sm text-mute">Ingest sources and deploy to see integrations details.</span>
          </div>
          <a
            href="/dashboard/agent-builder"
            className="h-10 px-lg bg-primary text-on-primary font-body-sm-strong rounded-pill flex items-center justify-center hover:opacity-90 transition-opacity mt-xs"
          >
            Create Agent
          </a>
        </div>
      ) : (
        <div className="bg-canvas border border-hairline rounded-md shadow-subtle overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-canvas-soft border-b border-hairline font-caption-mono text-mute text-xs">
                <th className="py-sm px-md">Agent Profile</th>
                <th className="py-sm px-md">Platforms Active</th>
                <th className="py-sm px-md">Deployment IDs / Links</th>
                <th className="py-sm px-md text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline font-body-sm">
              {agents.map((agent) => (
                <tr key={agent.id} className="hover:bg-canvas-soft-2/50">
                  <td className="py-sm px-md flex flex-col gap-xxs max-w-[300px]">
                    <span className="font-body-sm-strong text-ink font-semibold">{agent.name}</span>
                    <span className="text-xs text-mute truncate">{agent.description}</span>
                    <span className="text-[10px] text-mute uppercase font-caption-mono mt-xxs">Ingested ID: {agent.kbId}</span>
                  </td>
                  
                  <td className="py-sm px-md">
                    <div className="flex flex-wrap gap-xs">
                      {agent.platforms.map((plat) => (
                        <span 
                          key={plat} 
                          className="px-xs py-[2px] rounded-full text-[10px] font-semibold bg-primary/10 text-primary border border-primary/20 uppercase"
                        >
                          {plat}
                        </span>
                      ))}
                    </div>
                  </td>

                  <td className="py-sm px-md">
                    <div className="flex flex-col gap-xxs">
                      {agent.deployments.map((dep: { url: string; platform: string; deployId: string }, index: number) => (
                        <a 
                          key={index}
                          href={dep.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-link hover:underline flex items-center gap-xxs"
                        >
                          {dep.platform}: {dep.deployId}
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      ))}
                    </div>
                  </td>

                  <td className="py-sm px-md text-right">
                    <form action={handleDelete} className="inline-block">
                      <input type="hidden" name="agentId" value={agent.id} />
                      <button 
                        type="submit" 
                        className="p-xs hover:bg-error/5 hover:text-error rounded-sm transition-colors"
                        title="Delete Agent"
                      >
                        <Trash2 className="w-4 h-4 text-mute hover:text-error" />
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="text-caption text-mute flex items-center gap-xxs mt-sm">
        <ShieldCheck className="w-4 h-4 text-link" />
        Synchronized endpoints active. Real-time GEO indexes update dynamically across all channels.
      </div>
    </div>
  );
}
