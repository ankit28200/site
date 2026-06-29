'use server';

import { auth } from '../../../auth';
import { db } from '../../../../../shared/db/index';
import { users, knowledgeChunks } from '../../../../../shared/db/schema';
import { eq, and } from 'drizzle-orm';
import { ingestKnowledgeBase } from '../../../../../shared/lib/rag';

export async function ingestUrlAction(url: string, locale: 'en') {
  const session = await auth();
  if (!session?.user?.email) return { success: false, error: 'Not authenticated' };

  try {
    const result = await ingestKnowledgeBase(
      { urlSources: [url], locale },
      session.user.email
    );
    return { success: result.success, chunksCreated: result.chunksCreated, error: result.error };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'Ingestion failed' };
  }
}

export async function deleteKnowledgeSource(sourceUrl: string) {
  const session = await auth();
  if (!session?.user?.email) return { success: false, error: 'Not authenticated' };

  try {
    const userEmail = session.user.email.toLowerCase().trim();
    const userRow = await db.query.users.findFirst({ where: eq(users.email, userEmail) });
    if (!userRow) return { success: false, error: 'User not found' };

    await db
      .delete(knowledgeChunks)
      .where(
        and(
          eq(knowledgeChunks.userId, userRow.id),
          eq(knowledgeChunks.sourceUrl, sourceUrl)
        )
      );

    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'Delete failed' };
  }
}
