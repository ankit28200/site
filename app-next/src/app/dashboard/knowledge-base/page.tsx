import { Metadata } from 'next';
import { auth } from '../../../auth';
import { redirect } from 'next/navigation';
import { db } from '../../../../../shared/db/index';
import { users, knowledgeChunks } from '../../../../../shared/db/schema';
import { eq, count, desc, sql } from 'drizzle-orm';
import KnowledgeBaseClient from './KnowledgeBaseClient';

export const metadata: Metadata = {
  title: 'Knowledge Base - SiteGPT',
};

export default async function KnowledgeBasePage() {
  const session = await auth();
  if (!session?.user?.email) redirect('/login');

  const userEmail = session.user.email.toLowerCase().trim();
  let userRow = await db.query.users.findFirst({ where: eq(users.email, userEmail) });
  if (!userRow) {
    const [inserted] = await db.insert(users).values({ email: userEmail }).returning();
    userRow = inserted;
  }

  // Aggregate knowledge base stats grouped by source URL
  const kbStats = await db
    .select({
      sourceUrl: knowledgeChunks.sourceUrl,
      chunkCount: count(knowledgeChunks.id),
      locale: knowledgeChunks.locale,
      lastIndexed: sql<string>`MAX(${knowledgeChunks.createdAt})`,
    })
    .from(knowledgeChunks)
    .where(eq(knowledgeChunks.userId, userRow.id))
    .groupBy(knowledgeChunks.sourceUrl, knowledgeChunks.locale)
    .orderBy(desc(sql`MAX(${knowledgeChunks.createdAt})`));

  const totalChunks = kbStats.reduce((sum, s) => sum + Number(s.chunkCount), 0);
  const totalSources = new Set(kbStats.map(s => s.sourceUrl)).size;
  const role = (session.user as { role?: string })?.role || 'free_tier';

  return (
    <KnowledgeBaseClient
      kbStats={kbStats.map(s => ({
        sourceUrl: s.sourceUrl || '(manual paste)',
        chunkCount: Number(s.chunkCount),
        locale: s.locale,
        lastIndexed: s.lastIndexed,
      }))}
      totalChunks={totalChunks}
      totalSources={totalSources}
      userRole={role}
    />
  );
}
