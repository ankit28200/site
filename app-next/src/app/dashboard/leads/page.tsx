import { Metadata } from 'next';
import { auth } from '../../../auth';
import { redirect } from 'next/navigation';
import { db } from '../../../../../shared/db/index';
import { users, leads } from '../../../../../shared/db/schema';
import { eq, desc } from 'drizzle-orm';
import { getUserSubscription } from '../../../../../shared/lib/userStore';
import LeadsClient from './LeadsClient';

export const metadata: Metadata = {
  title: 'Leads - SiteGPT',
};

export default async function LeadsPage() {
  const session = await auth();
  if (!session?.user?.email) redirect('/login');

  const userEmail = session.user.email.toLowerCase().trim();
  let userRow = await db.query.users.findFirst({ where: eq(users.email, userEmail) });
  if (!userRow) {
    const [inserted] = await db.insert(users).values({ email: userEmail }).returning();
    userRow = inserted;
  }

  const sub = await getUserSubscription(userEmail);
  const role = sub.role || 'free_tier';

  // Base query for leads filtered by current user
  const baseQuery = db
    .select()
    .from(leads)
    .where(eq(leads.userId, userRow.id))
    .orderBy(desc(leads.createdAt));

  const leadsList = await (role === 'free_tier'
    ? baseQuery.limit(10)
    : role === 'growth_tier'
      ? baseQuery.limit(500)
      : baseQuery);

  const serializedLeads = leadsList.map(l => ({
    id: l.id,
    email: l.email || '',
    wechatId: l.wechatId || '',
    domain: l.domain,
    scanScore: l.scanScore,
    industry: l.industry,
    source: l.source,
    createdAt: l.createdAt.toISOString(),
  }));

  const canExport = role !== 'free_tier';
  const advancedFilters = role === 'scale_tier';

  return (
    <LeadsPageContent
      leadsList={serializedLeads}
      userRole={role}
      canExport={canExport}
      advancedFilters={advancedFilters}
    />
  );
}

// Inline wrap component to keep types clean and simple
function LeadsPageContent({
  leadsList,
  userRole,
  canExport,
  advancedFilters,
}: {
  leadsList: any[];
  userRole: string;
  canExport: boolean;
  advancedFilters: boolean;
}) {
  return (
    <LeadsClient
      leadsList={leadsList}
      userRole={userRole}
      canExport={canExport}
      advancedFilters={advancedFilters}
    />
  );
}
