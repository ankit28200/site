import React from 'react';
import { Metadata } from 'next';
import { auth } from '../../../auth';
import AgentBuilderWizard from './AgentBuilderWizard';

export const metadata: Metadata = {
  title: 'Agent Builder - SiteGPT',
};

export default async function AgentBuilderPage() {
  const session = await auth();
  const userRole = (session?.user as { role?: string })?.role || 'free_tier';

  return (
    <div className="flex flex-col gap-lg">
      <header className="border-b border-hairline pb-md">
        <h1 className="font-display-lg text-ink font-semibold">Agent Builder.</h1>
        <p className="font-body-sm text-body">
          Ingest custom knowledge bases, define system prompts, and deploy multi-platform AI agents.
        </p>
      </header>

      {/* Render the interactive client wizard component */}
      <AgentBuilderWizard userRole={userRole} />
    </div>
  );
}
