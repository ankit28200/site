import React from 'react';
import { currentUser } from '@clerk/nextjs/server';
import { UserButton } from '@clerk/nextjs';
import { redirect } from 'next/navigation';
import { LayoutDashboard, CreditCard, ShieldCheck, Activity, Database, BarChart2, Settings, Users, LogOut } from 'lucide-react';
import { getUserSubscription } from 'shared/lib/userStore';
import { LogoutButton } from '../../components/LogoutButton';

interface LayoutProps {
  children: React.ReactNode;
}

export default async function DashboardLayout({ children }: LayoutProps) {
  const user = await currentUser();
  if (!user) redirect('/login');

  const primaryEmail = (
    user.emailAddresses?.find(e => e.id === user.primaryEmailAddressId)?.emailAddress
    || user.emailAddresses?.[0]?.emailAddress
    || ''
  );

  const sub = await getUserSubscription(primaryEmail);
  const userRole = sub.role || 'free_tier';
  const userName = user.fullName || user.username || primaryEmail.split('@')[0];

  return (
    <div className="flex min-h-screen bg-canvas-soft">
      {/* Sidebar Navigation */}
      <aside className="w-64 border-r border-hairline bg-canvas p-md flex flex-col justify-between hidden md:flex">
        <div className="flex flex-col gap-lg">
          <div className="flex items-center gap-xs font-display-sm text-ink px-xs">
            <span className="w-6 h-6 bg-primary rounded-xs flex items-center justify-center text-on-primary font-bold text-sm">S</span>
            <span className="tracking-tight">SiteGPT</span>
          </div>

          <nav className="flex flex-col gap-xxs">
            <a
              href="/dashboard"
              className="flex items-center gap-sm px-sm py-xs font-body-sm hover:bg-canvas-soft-2 text-ink rounded-sm transition-colors"
            >
              <LayoutDashboard className="w-4 h-4 text-ink" />
              Overview
            </a>
            <a
              href="/dashboard/agent-builder"
              className="flex items-center gap-sm px-sm py-xs hover:bg-canvas-soft-2 font-body-sm text-body hover:text-ink rounded-sm transition-colors"
            >
              <Activity className="w-4 h-4 text-body" />
              Agent Builder
            </a>
            <a
              href="/dashboard/agents"
              className="flex items-center gap-sm px-sm py-xs hover:bg-canvas-soft-2 font-body-sm text-body hover:text-ink rounded-sm transition-colors"
            >
              <Activity className="w-4 h-4 text-body" />
              Deployed Agents
            </a>
            <a
              href="/dashboard/billing"
              className="flex items-center gap-sm px-sm py-xs hover:bg-canvas-soft-2 font-body-sm text-body hover:text-ink rounded-sm transition-colors"
            >
              <CreditCard className="w-4 h-4 text-body" />
              Billing
            </a>
            <a
              href="/dashboard/knowledge-base"
              className="flex items-center gap-sm px-sm py-xs hover:bg-canvas-soft-2 font-body-sm text-body hover:text-ink rounded-sm transition-colors"
            >
              <Database className="w-4 h-4 text-body" />
              Knowledge Base
            </a>
            <a
              href="/dashboard/analytics"
              className="flex items-center gap-sm px-sm py-xs hover:bg-canvas-soft-2 font-body-sm text-body hover:text-ink rounded-sm transition-colors"
            >
              <BarChart2 className="w-4 h-4 text-body" />
              API Analytics
            </a>
            <a
              href="/dashboard/leads"
              className="flex items-center gap-sm px-sm py-xs hover:bg-canvas-soft-2 font-body-sm text-body hover:text-ink rounded-sm transition-colors"
            >
              <Users className="w-4 h-4 text-body" />
              Leads
            </a>
            <a
              href="/dashboard/settings"
              className="flex items-center gap-sm px-sm py-xs hover:bg-canvas-soft-2 font-body-sm text-body hover:text-ink rounded-sm transition-colors"
            >
              <Settings className="w-4 h-4 text-body" />
              Settings
            </a>
          </nav>
        </div>

        {/* Footer Area */}
        <div className="flex flex-col gap-sm">
          <div className="p-xs bg-canvas-soft border border-hairline rounded-md flex flex-col gap-xxs">
            <div className="flex items-center gap-xs font-body-sm-strong text-ink">
              <ShieldCheck className="w-4 h-4 text-link" />
              Secure Compliance
            </div>
            <span className="font-caption text-mute truncate">{primaryEmail}</span>
            <span className="text-[10px] uppercase font-caption-mono text-link font-bold mt-xxs">{userRole}</span>
          </div>

          <LogoutButton className="w-full h-9 flex items-center justify-center gap-xs border border-hairline bg-canvas hover:bg-canvas-soft-2 font-body-sm-strong text-ink rounded-sm transition-colors">
            <LogOut className="w-4 h-4 text-body" />
            Log Out
          </LogoutButton>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-grow flex flex-col min-h-screen">
        {/* Mobile Nav Header */}
        <header className="h-14 border-b border-hairline bg-canvas flex items-center justify-between px-lg md:hidden">
          <div className="flex items-center gap-xs font-display-sm text-ink">
            <span className="w-5 h-5 bg-primary rounded-xs flex items-center justify-center text-on-primary font-bold text-xs">S</span>
            <span className="tracking-tight">SiteGPT</span>
          </div>

          <div className="flex items-center gap-xs">
            <UserButton
              appearance={{
                elements: {
                  userButtonBox: 'max-sm:hidden',
                },
              }}
            />
            <LogoutButton className="text-body hover:text-ink">
              <LogOut className="w-4 h-4" />
            </LogoutButton>
          </div>
        </header>

        <main className="flex-1 p-lg md:p-xl">
          {children}
        </main>
      </div>
    </div>
  );
}
