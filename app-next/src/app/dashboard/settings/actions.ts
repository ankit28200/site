'use server';

import { auth } from '../../../auth';
import { db, userApiKeys, users } from 'shared/db';
import { eq, and } from 'drizzle-orm';

export async function saveApiKeys(keys: Record<string, string>) {
  const session = await auth();
  if (!session?.user?.email) return { success: false, error: 'Not authenticated' };

  const [user] = await db.select().from(users).where(eq(users.email, session.user.email)).limit(1);
  if (!user) return { success: false, error: 'User not found' };

  for (const [provider, key] of Object.entries(keys)) {
    if (!key?.trim()) continue;
    const existing = await db.select().from(userApiKeys).where(and(eq(userApiKeys.userId, user.id), eq(userApiKeys.provider, provider))).limit(1);
    if (existing.length > 0) {
      await db.update(userApiKeys).set({ encryptedKey: key.trim(), updatedAt: new Date() }).where(eq(userApiKeys.id, existing[0].id));
    } else {
      await db.insert(userApiKeys).values({ userId: user.id, provider, encryptedKey: key.trim() });
    }
  }

  return { success: true, message: 'API keys saved securely.' };
}

export async function getApiKeys() {
  const session = await auth();
  if (!session?.user?.email) return { success: false, error: 'Not authenticated', keys: {} };

  const [user] = await db.select().from(users).where(eq(users.email, session.user.email)).limit(1);
  if (!user) return { success: false, error: 'User not found', keys: {} };

  const keys = await db.select().from(userApiKeys).where(eq(userApiKeys.userId, user.id));
  const result: Record<string, string> = {};
  for (const k of keys) {
    result[k.provider] = k.encryptedKey.replace(/^(.{4}).*(.{4})$/, (_: string, start: string, end: string) => `${start}${'*'.repeat(32)}${end}`);
  }

  return { success: true, keys: result };
}
