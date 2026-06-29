import { db } from '../db/index';
import { knowledgeChunks } from '../db/schema';
import { eq, and, gt } from 'drizzle-orm';
import { logApiUsage } from './api-usage';

// Provider circuit breaker state parameters
interface CircuitBreaker {
  failures: number;
  disabledUntil: number;
}

const circuitBreakers: Record<string, CircuitBreaker> = {
  openai: { failures: 0, disabledUntil: 0 },
  qwen: { failures: 0, disabledUntil: 0 }
};

// Standard retry loop with exponential backoff delays
async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  provider: 'openai' | 'qwen',
  retries = 3,
  delays = [1000, 3000, 8000]
): Promise<T> {
  let lastError: any;
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fn();
      // Reset circuit breaker failures on success
      circuitBreakers[provider].failures = 0;
      return res;
    } catch (err: any) {
      lastError = err;
      console.warn(`[${provider}] Attempt ${i + 1} failed:`, err.message || err);
      
      // Increment failures
      circuitBreakers[provider].failures++;
      if (circuitBreakers[provider].failures >= 5) {
        circuitBreakers[provider].disabledUntil = Date.now() + 5 * 60 * 1000; // Disable for 5 mins
        console.error(`[${provider}] Circuit breaker activated! Disabled for 5 minutes.`);
      }

      if (i < retries - 1) {
        await new Promise(resolve => setTimeout(resolve, delays[i]));
      }
    }
  }
  throw lastError;
}

/**
 * Call OpenAI API for text-embedding-3-small
 */
async function callOpenAI(text: string): Promise<{ vector: number[]; tokens: number; cost: number }> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('Missing OpenAI API Key');
  }

  const response = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      input: text,
      model: 'text-embedding-3-small'
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI HTTP Error: ${response.status} - ${errorText}`);
  }

  const json = await response.json();
  const vector = json.data[0].embedding;
  const tokens = json.usage?.total_tokens || Math.ceil(text.length / 4);
  const cost = tokens * 0.00000002; // $0.00002 per 1k tokens

  return { vector, tokens, cost };
}

/**
 * Call Qwen API for qwen-embedding-v1
 */
async function callQwen(text: string): Promise<{ vector: number[]; tokens: number; cost: number }> {
  const apiKey = process.env.QWEN_API_KEY;
  if (!apiKey) {
    throw new Error('Missing Qwen API Key');
  }

  // DashScope/Qwen standard embeddings endpoint
  const response = await fetch('https://dashscope.aliyuncs.com/api/v1/services/embeddings/text-embedding/text-embedding', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'text-embedding-v1',
      input: { texts: [text] }
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Qwen DashScope HTTP Error: ${response.status} - ${errorText}`);
  }

  const json = await response.json();
  const vector = json.output?.embeddings?.[0]?.embedding;
  if (!vector) {
    throw new Error('No embedding returned from Qwen API');
  }

  const tokens = json.usage?.total_tokens || Math.ceil(text.length / 4);
  const cost = tokens * 0.0000001; // $0.0001 per 1k tokens

  return { vector, tokens, cost };
}

/**
 * Unified embedding entry point
 */
export async function getVectorEmbedding(
  text: string,
  locale: 'en',
  userEmail = 'anonymous@sitegpt.ai'
): Promise<number[]> {
  // 1. Sanitize text input
  const cleanText = text.trim().replace(/\r\n/g, '\n').replace(/\n+/g, '\n');
  if (!cleanText) {
    return new Array(1536).fill(0);
  }

  try {
    // 2. Try 24hr TTL deduplication database lookup
    const oneDayAgo = new Date(Date.now() - 24 * 3600 * 1000);
    const cached = await db.select({ embedding: knowledgeChunks.embedding })
      .from(knowledgeChunks)
      .where(
        and(
          eq(knowledgeChunks.content, cleanText),
          gt(knowledgeChunks.createdAt, oneDayAgo)
        )
      )
      .limit(1);

    if (cached.length > 0 && cached[0].embedding) {
      console.log('Deduplication cache hit: pulled vector from database.');
      return cached[0].embedding;
    }

    // 3. Routing parameters selection
    const primaryProvider = 'openai';
    const secondaryProvider = 'openai';

    const providers = [primaryProvider, secondaryProvider];

    for (const provider of providers) {
      const now = Date.now();
      
      // Verify circuit breaker status
      if (circuitBreakers[provider].disabledUntil > now) {
        console.warn(`[${provider}] Skipped by circuit breaker.`);
        continue;
      }

      try {
        let result;
        if (provider === 'openai') {
          result = await retryWithBackoff(() => callOpenAI(cleanText), 'openai');
        } else {
          result = await retryWithBackoff(() => callQwen(cleanText), 'qwen');
        }

        // Log transaction logs
        await logApiUsage(userEmail, provider, result.tokens, result.cost, 'success');
        return result.vector;

      } catch (err: any) {
        console.error(`[${provider}] Ingestion endpoint failed:`, err.message || err);
        const tokensEstimate = Math.ceil(cleanText.length / 4);
        const costEstimate = provider === 'openai' ? tokensEstimate * 0.00000002 : tokensEstimate * 0.0000001;
        await logApiUsage(userEmail, provider, tokensEstimate, costEstimate, 'failed', err.message || 'API Exception');
      }
    }

    // 4. Fallback Mock Handler to avoid broken client experiences
    console.warn('All embeddings API providers failed. Reverting to local mock vectors.');
    const mockVector: number[] = new Array(1536).fill(0);
    // Simple deterministic mock vector values
    for (let i = 0; i < mockVector.length; i++) {
      mockVector[i] = Math.sin(cleanText.charCodeAt(i % cleanText.length) + i) * 0.1;
    }
    return mockVector;

  } catch (err: any) {
    console.error('Unified embeddings driver error:', err);
    return new Array(1536).fill(0);
  }
}
