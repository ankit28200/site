// Server-only RAG knowledge base ingestion engine with LlamaIndex schemas and PGVector structures
import { runWebsiteScan, getMockReport } from './firecrawl';
import { distributeAgent, type AgentConfig } from './distribution';
import { getUserSubscription } from './userStore';
import { db } from '../db/index';
import { users, knowledgeChunks } from '../db/schema';
import { eq, and, sql } from 'drizzle-orm';
import { getVectorEmbedding } from './embeddings';
import { checkUserApiLimits } from './api-usage';

// Types alignment
export interface IngestionConfig {
  urlSources: string[];
  rawTextPaste?: string;
  locale: 'en';
  customChunkSize?: number;
  customChunkOverlap?: number;
}

export interface ChunkNode {
  id: string;
  knowledgeBaseId: string;
  text: string;
  sourceUrl?: string;
  embedding: number[];
  createdAt: string;
}

export interface RagSearchResult {
  chunk: ChunkNode;
  similarity: number;
}

export interface IngestionResult {
  success: boolean;
  knowledgeBaseId: string;
  chunksCreated: number;
  error?: string;
}

// Global in-memory simulation cache for vectors to save API billing costs
interface VectorCacheEntry {
  vector: number[];
  expiresAt: number;
}
const embeddingCache = new Map<string, VectorCacheEntry>();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 Hour TTL



// 1. Sanitization Helper: Strips standard header/footer junk, scripts, styles, and cookie popups
export function sanitizeContent(rawHtmlOrMarkdown: string): string {
  if (!rawHtmlOrMarkdown) return '';

  let text = rawHtmlOrMarkdown;

  // Strip script, style, head, and nav tags if HTML
  text = text.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  text = text.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
  text = text.replace(/<nav\b[^<]*(?:(?!<\/nav>)<[^<]*)*<\/nav>/gi, '');
  text = text.replace(/<footer\b[^<]*(?:(?!<\/footer>)<[^<]*)*<\/footer>/gi, '');

  // Strip common cookie banner keywords or prompt lines
  text = text.replace(/(?:cookie consent|cookies policy|accept all cookies|privacy policy summary|subscribe to our newsletter|all rights reserved)/gi, '');

  // Clean HTML markup structures
  text = text.replace(/<[^>]*>/g, ' ');

  // Clean markdown URL link brackets to leave only text
  text = text.replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1');

  // Normalize excessive white lines
  text = text.replace(/\s+/g, ' ').trim();

  return text;
}

// 2. Semantic Paragraph-Aligned Chunker (1024 chars, 20% overlap)
export function chunkSanitizedText(
  text: string, 
  chunkSize: number = 1024, 
  overlap: number = 204
): string[] {
  if (!text) return [];

  const chunks: string[] = [];
  let index = 0;

  while (index < text.length) {
    let endIndex = Math.min(index + chunkSize, text.length);

    // If we're not at the absolute end, search back for a semantic paragraph or sentence break
    if (endIndex < text.length) {
      const boundaryText = text.substring(index, endIndex);
      
      // Look for double newlines first, then single newlines, then sentence period endings
      let splitOffset = boundaryText.lastIndexOf('\n\n');
      if (splitOffset === -1) splitOffset = boundaryText.lastIndexOf('\n');
      if (splitOffset === -1) splitOffset = boundaryText.lastIndexOf('. ');
      
      // If we found a semantic boundary within the last 30% of the chunk size, split there
      if (splitOffset > chunkSize * 0.7) {
        endIndex = index + splitOffset + 1;
      }
    }

    chunks.push(text.substring(index, endIndex).trim());
    
    // Advance forward, respecting overlap size rules
    index = endIndex - overlap;
    if (index >= text.length || endIndex === text.length) {
      break;
    }
  }

  return chunks.filter(c => c.length > 30);
}

// 4. Ingestion Engine featuring Subscription Permission Guards
export async function ingestKnowledgeBase(
  config: IngestionConfig, 
  userEmail: string = ''
): Promise<IngestionResult> {
  const sub = await getUserSubscription(userEmail);
  let activeRole = sub.role || 'free_tier';
  if (sub.status === 'past_due' && sub.gracePeriodEnd && Date.now() > new Date(sub.gracePeriodEnd).getTime()) {
    activeRole = 'free_tier';
  }

  // 1. Validate Tier Constraints
  const totalUrls = config.urlSources.length;
  
  if (activeRole === 'free_tier') {
    if (totalUrls > 1) {
      return { success: false, knowledgeBaseId: '', chunksCreated: 0, error: 'Free tier is limited to a maximum of 1 URL source.' };
    }
    if (totalUrls > 0 && config.urlSources.length > 1) {
      return { success: false, knowledgeBaseId: '', chunksCreated: 0, error: 'Batch imports are locked on Free tier.' };
    }
  } else if (activeRole === 'growth_tier') {
    if (totalUrls > 50) {
      return { success: false, knowledgeBaseId: '', chunksCreated: 0, error: 'Growth tier limits maximum of 50 URL sources.' };
    }
    if (totalUrls > 10) {
      return { success: false, knowledgeBaseId: '', chunksCreated: 0, error: 'Growth tier is limited to batch imports of max 10 URLs at a time.' };
    }
  }

  let fullSanitizedText = '';
  
  // Ingest URL Sources
  for (const url of config.urlSources) {
    try {
      // Calls existing Firecrawl wrapper to fetch markdown content
      const scan = await runWebsiteScan(url);
      const content = scan.meta.description || '';
      fullSanitizedText += `\nSource: ${url}\n${sanitizeContent(content)}`;
    } catch (err) {
      console.warn(`Failed crawling ${url}:`, err);
    }
  }

  // Ingest Paste Input
  if (config.rawTextPaste) {
    fullSanitizedText += `\n${sanitizeContent(config.rawTextPaste)}`;
  }

  if (!fullSanitizedText.trim()) {
    return { success: false, knowledgeBaseId: '', chunksCreated: 0, error: 'No readable text content found to index.' };
  }

  // Chunker settings
  const chunkSize = config.customChunkSize || 1024;
  const overlap = config.customChunkOverlap || Math.floor(chunkSize * 0.2);

  // Growth & Free tiers are blocked from custom chunks controls
  const finalChunkSize = activeRole === 'scale_tier' ? chunkSize : 1024;
  const finalOverlap = activeRole === 'scale_tier' ? overlap : 204;

  const rawChunks = chunkSanitizedText(fullSanitizedText, finalChunkSize, finalOverlap);
  
  // Enforce chunk volume gates
  let allowedChunks = rawChunks;
  if (activeRole === 'free_tier') {
    if (rawChunks.length > 10) {
      allowedChunks = rawChunks.slice(0, 10);
    }
  } else if (activeRole === 'growth_tier') {
    if (rawChunks.length > 1000) {
      allowedChunks = rawChunks.slice(0, 1000);
    }
  }

  // 1. Verify embedding API limits before processing
  const estimatedTokens = Math.max(1, Math.ceil(allowedChunks.join('').length / 4));
  const limitCheck = await checkUserApiLimits(userEmail, 'embedding', estimatedTokens);
  if (!limitCheck.allowed) {
    return {
      success: false,
      knowledgeBaseId: '',
      chunksCreated: 0,
      error: limitCheck.error
    };
  }

  // Resolve user
  const cleanEmail = userEmail.toLowerCase().trim();
  let userRow = await db.query.users.findFirst({
    where: eq(users.email, cleanEmail)
  });

  if (!userRow) {
    const [insertedUser] = await db.insert(users).values({
      email: cleanEmail
    }).returning();
    userRow = insertedUser;
  }

  // Embed and write to PostgreSQL via Drizzle
  let chunksCreated = 0;
  for (const text of allowedChunks) {
    const embedding = await getVectorEmbedding(text, config.locale, cleanEmail);
    
    await db.insert(knowledgeChunks).values({
      userId: userRow.id,
      sourceUrl: config.urlSources[0] || null,
      content: text,
      embedding: embedding,
      chunkIndex: chunksCreated,
      locale: 'en'
    });
    
    chunksCreated++;
  }

  return {
    success: true,
    knowledgeBaseId: userRow.id,
    chunksCreated
  };
}

// 5. Query Vector Search (PGVector <=> similarity interface queries mockup)
export async function queryKnowledgeBase(
  kbId: string, 
  query: string, 
  locale: 'en',
  userEmail: string = '',
  k: number = 5
): Promise<RagSearchResult[]> {
  const sub = await getUserSubscription(userEmail);
  let activeRole = sub.role || 'free_tier';
  if (sub.status === 'past_due' && sub.gracePeriodEnd && Date.now() > new Date(sub.gracePeriodEnd).getTime()) {
    activeRole = 'free_tier';
  }
  
  const queryVector = await getVectorEmbedding(query, locale);

  const cleanEmail = userEmail.toLowerCase().trim();
  const userRow = await db.query.users.findFirst({
    where: eq(users.email, cleanEmail)
  });
  if (!userRow) return [];

  const results = await db.select({
    id: knowledgeChunks.id,
    content: knowledgeChunks.content,
    sourceUrl: knowledgeChunks.sourceUrl,
    chunkIndex: knowledgeChunks.chunkIndex,
    locale: knowledgeChunks.locale,
    createdAt: knowledgeChunks.createdAt,
    embedding: knowledgeChunks.embedding
  })
  .from(knowledgeChunks)
  .where(
    and(
      eq(knowledgeChunks.userId, userRow.id),
      eq(knowledgeChunks.locale, 'en')
    )
  );

  function cosineSimilarity(a: number[], b: number[]): number {
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    const len = Math.min(a.length, b.length);
    for (let i = 0; i < len; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    return normA && normB ? dotProduct / (Math.sqrt(normA) * Math.sqrt(normB)) : 0;
  }

  const mapped = results.map(row => {
    const sim = cosineSimilarity(row.embedding || [], queryVector);
    return {
      chunk: {
        id: row.id,
        knowledgeBaseId: userRow.id,
        text: row.content,
        sourceUrl: row.sourceUrl || undefined,
        embedding: row.embedding || [],
        createdAt: row.createdAt.toISOString()
      },
      similarity: sim
    };
  });

  mapped.sort((a, b) => b.similarity - a.similarity);
  return mapped.slice(0, k);
}

// 6. Distribution Adapters Connection Helper
export async function exportKnowledgeBaseForAgent(
  kbId: string, 
  agentName: string, 
  platforms: ('chatgpt' | 'perplexity' | 'gemini' | 'doubao' | 'wenxin')[],
  userEmail: string = ''
): Promise<any> {
  const sub = await getUserSubscription(userEmail);
  let activeRole = sub.role || 'free_tier';
  if (sub.status === 'past_due' && sub.gracePeriodEnd && Date.now() > new Date(sub.gracePeriodEnd).getTime()) {
    activeRole = 'free_tier';
  }

  const cleanEmail = userEmail.toLowerCase().trim();
  const userRow = await db.query.users.findFirst({
    where: eq(users.email, cleanEmail)
  });
  if (!userRow) {
    return {
      distribution: { success: false, error: 'User profiles mismatch.' },
      knowledgeContextExcerpt: ''
    };
  }

  // Find knowledge base text chunks
  const chunks = await db.select({ content: knowledgeChunks.content })
    .from(knowledgeChunks)
    .where(eq(knowledgeChunks.userId, userRow.id));
  const texts = chunks.map(c => c.content);

  const mergedKnowledge = texts.join('\n\n');
  const agentConfig: AgentConfig = {
    name: agentName,
    description: `AI Agent utilizing knowledge base ID: ${kbId}`,
    knowledgeBaseUrl: `https://sitegpt.ai/kb/${kbId}`,
    platforms,
    customCname: activeRole === 'scale_tier' ? `kb-${kbId}.sitegpt.ai` : undefined
  };

  const distribution = await distributeAgent(agentConfig, activeRole, userEmail);
  
  return {
    distribution,
    knowledgeContextExcerpt: mergedKnowledge.substring(0, 1000)
  };
}
