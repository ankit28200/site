'use server';

import { auth } from '../../../auth';
import { ingestKnowledgeBase, queryKnowledgeBase, exportKnowledgeBaseForAgent } from 'shared/lib/rag';
import { db, deployedAgents, users } from 'shared/db';
import { eq } from 'drizzle-orm';

export interface DeployedAgent {
  id: string;
  name: string;
  description: string;
  kbId: string;
  platforms: string[];
  customCname?: string;
  createdAt: string;
  status: 'active' | 'updating';
  deployments: { platform: string; url: string; deployId: string }[];
}



// In-memory rate limiting tracking
const rateLimitTable = new Map<string, { count: number; windowStart: number }>();

function checkRateLimit(userId: string, userRole: string): { allowed: boolean; error?: string } {
  const now = Date.now();
  const limitWindow = 60 * 1000; // 1 minute window
  const limit = userRole === 'free_tier' ? 1 : userRole === 'growth_tier' ? 10 : 99999;

  const current = rateLimitTable.get(userId) || { count: 0, windowStart: now };

  if (now - current.windowStart > limitWindow) {
    current.count = 1;
    current.windowStart = now;
    rateLimitTable.set(userId, current);
    return { allowed: true };
  }

  if (current.count >= limit) {
    return { 
      allowed: false, 
      error: `Rate limit exceeded. ${userRole === 'free_tier' ? 'Free tier is limited to 1 ingestion per minute.' : 'Growth tier is limited to 10 ingestions per minute.'} Upgrade to Scale for unlimited access.`
    };
  }

  current.count++;
  rateLimitTable.set(userId, current);
  return { allowed: true };
}

/**
 * Server action to ingest knowledge sources into the shared RAG engine
 */
export async function ingestSourcesAction(payload: {
  urlSources: string[];
  rawTextPaste?: string;
  locale: 'en';
  customChunkSize?: number;
  customChunkOverlap?: number;
}) {
  const session = await auth();
  if (!session || !session.user) {
    return { success: false, error: 'Unauthorized session.' };
  }

  const userId = session.user.email || 'anon';
  const userRole = (session.user as { role?: string }).role || 'free_tier';

  // 1. Enforce Server Action Rate Limit
  const rateLimit = checkRateLimit(userId, userRole);
  if (!rateLimit.allowed) {
    return { success: false, error: rateLimit.error };
  }

  try {
    const result = await ingestKnowledgeBase(payload, userId);
    return {
      success: result.success,
      knowledgeBaseId: result.knowledgeBaseId,
      chunksCreated: result.chunksCreated,
      error: result.error
    };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'Ingestion engine failure.' };
  }
}

/**
 * Server action to run query tests inside the live preview chatbot
 */
export async function queryAgentPreviewAction(kbId: string, query: string, locale: 'en') {
  const session = await auth();
  if (!session || !session.user) {
    return { success: false, error: 'Unauthorized.' };
  }

  const userEmail = session.user.email || 'anon';

  try {
    const results = await queryKnowledgeBase(kbId, query, locale, userEmail, 2);
    if (results.length === 0) {
      return { 
        success: true, 
        answer: 'I could not find any relevant matches in the knowledge base. Please check your ingestion sources.' 
      };
    }

    // Simulate synthesis answer quoting RAG vector nodes
    const topSnippet = results[0].chunk.text;
    const answer = `Based on the ingested files: "${topSnippet.substring(0, 180)}..." (Relevance Score: ${Math.round(results[0].similarity * 100)}%)`;
    
    return { success: true, answer };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'RAG search failure.' };
  }
}

/**
 * Server action to deploy and export distribution files for all target platforms
 */
export async function deployAgentAction(payload: {
  name: string;
  description: string;
  kbId: string;
  platforms: ('chatgpt' | 'perplexity' | 'gemini' | 'doubao' | 'wenxin')[];
  customCname?: string;
}) {
  const session = await auth();
  if (!session || !session.user) {
    return { success: false, error: 'Unauthorized session.' };
  }

  const userEmail = session.user.email || 'anon';

  try {
    // 1. Double layer checks inside server action
    const exportResult = await exportKnowledgeBaseForAgent(
      payload.kbId, 
      payload.name, 
      payload.platforms, 
      userEmail
    );

    if (!exportResult.distribution.success) {
      return { success: false, error: exportResult.distribution.error };
    }

    // Resolve user profile row
    let userRow = await db.query.users.findFirst({
      where: eq(users.email, userEmail)
    });
    if (!userRow) {
      const [insertedUser] = await db.insert(users).values({ email: userEmail }).returning();
      userRow = insertedUser;
    }

    const agentId = `agent_${Date.now()}`;
    const deployments = (exportResult.distribution.distributions as { platform: string; publicUrl?: string; deploymentId?: string }[]).map((dist) => ({
      platform: dist.platform,
      url: dist.publicUrl || `https://sitegpt.ai/share/${agentId}?platform=${dist.platform}`,
      deployId: dist.deploymentId || `dep_${dist.platform}_${Math.random().toString(36).substr(2, 6)}`
    }));

    await db.insert(deployedAgents).values({
      userId: userRow.id,
      name: payload.name,
      systemPrompt: payload.description,
      enabledPlatforms: payload.platforms,
      deploymentIds: deployments,
      status: 'active'
    });

    return {
      success: true,
      agentId,
      deployments
    };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'Deployment action failed.' };
  }
}

/**
 * Fetch all active agents
 */
export async function getDeployedAgentsAction() {
  const session = await auth();
  if (!session || !session.user || !session.user.email) {
    return [];
  }

  const email = session.user.email;

  try {
    const userRow = await db.query.users.findFirst({
      where: eq(users.email, email)
    });
    if (!userRow) return [];

    const list = await db.select().from(deployedAgents).where(eq(deployedAgents.userId, userRow.id));

    return list.map(agent => ({
      id: agent.id,
      name: agent.name,
      description: agent.systemPrompt || '',
      kbId: agent.userId,
      platforms: agent.enabledPlatforms || [],
      createdAt: agent.createdAt.toISOString(),
      status: agent.status as 'active' | 'updating',
      deployments: (agent.deploymentIds as { url: string; platform: string; deployId: string }[]) || []
    }));
  } catch (err) {
    console.error('Failed reading deployed agents from database:', err);
    return [];
  }
}

/**
 * Delete a deployed agent
 */
export async function deleteAgentAction(agentId: string) {
  const session = await auth();
  if (!session) {
    return { success: false, error: 'Unauthorized.' };
  }

  try {
    await db.delete(deployedAgents).where(eq(deployedAgents.id, agentId));
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'Deletion statement failed.' };
  }
}
