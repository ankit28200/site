import React from 'react';
import { Metadata } from 'next';
import { auth } from '../../../auth';
import { getUserSubscription } from 'shared/lib/userStore';
import { getDeployedAgentsAction } from '../agent-builder/actions';
import BillingDashboard from './BillingDashboard';

export const metadata: Metadata = {
  title: 'Billing - SiteGPT',
};

export default async function BillingPage() {
  const session = await auth();
  const email = session?.user?.email || 'user@example.com';
  const sub = await getUserSubscription(email);

  // Fetch active usage metrics dynamically from our workspace RAG/Adapter layers
  const agents = await getDeployedAgentsAction();
  const activeAgentCount = agents.length;
  
  // Estimate chunk usage count
  const totalChunks = activeAgentCount * 12; // Dynamic estimation based on active agents

  return (
    <div className="flex flex-col gap-lg">
      <header className="border-b border-hairline pb-md flex justify-between items-center">
        <div className="flex flex-col">
          <h1 className="font-display-lg text-ink font-semibold">Account & Billing.</h1>
          <p className="font-body-sm text-body">Manage subscription tiers, billing logs, and payment gateways.</p>
        </div>
      </header>

      <BillingDashboard 
        sub={sub} 
        activeAgentCount={activeAgentCount} 
        totalChunks={totalChunks} 
      />
    </div>
  );
}
