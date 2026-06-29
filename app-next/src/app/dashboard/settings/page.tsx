import { Metadata } from 'next';
import { auth } from '../../../auth';
import { redirect } from 'next/navigation';
import SettingsClient from './SettingsClient';

export const metadata: Metadata = {
  title: 'Settings - SiteGPT',
};

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user?.email) redirect('/login');

  const userEmail = session.user.email;
  const userRole = (session.user as { role?: string })?.role || 'free_tier';

  return <SettingsClient userEmail={userEmail} userRole={userRole} />;
}
