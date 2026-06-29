import { pgTable, uuid, text, timestamp, integer, pgEnum, customType, index, jsonb, doublePrecision } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// Custom vector type mapped to standard PostgreSQL double precision[] array to bypass pgvector requirements in dev environments
export const vector = customType<{ data: number[]; driverData: string; config: { dimensions: number } }>({
  dataType(config) {
    return 'double precision[]';
  },
  toDriver(value: number[]): string {
    return `{${value.join(',')}}`;
  },
  fromDriver(value: any): number[] {
    if (Array.isArray(value)) {
      return value.map(Number);
    }
    if (typeof value === 'string') {
      return value.replace(/[{}[\]]/g, '').split(',').map(Number);
    }
    return value;
  }
});

// Enums definitions
export const planTierEnum = pgEnum('plan_tier', ['free_tier', 'growth_tier', 'scale_tier']);
export const subscriptionStatusEnum = pgEnum('subscription_status', ['active', 'past_due', 'cancelled', 'expired']);
export const localeEnum = pgEnum('locale_tier', ['en']);
export const agentStatusEnum = pgEnum('agent_status', ['active', 'deploying', 'error']);

// 1. Users Table
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').unique().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  lastLoginAt: timestamp('last_login_at')
});

// 2. Subscriptions Table
export const subscriptions = pgTable('subscriptions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  lemonSqueezyCustomerId: text('lemon_squeezy_customer_id'),
  lemonSqueezySubscriptionId: text('lemon_squeezy_subscription_id').unique(),
  planTier: planTierEnum('plan_tier').default('free_tier').notNull(),
  status: subscriptionStatusEnum('status').default('active').notNull(),
  currentPeriodEnd: timestamp('current_period_end').notNull(),
  gracePeriodEnd: timestamp('grace_period_end'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
});

// 3. Knowledge Chunks Table
export const knowledgeChunks = pgTable('knowledge_chunks', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  sourceUrl: text('source_url'),
  content: text('content').notNull(),
  embedding: vector('embedding', { dimensions: 1536 }).notNull(),
  chunkIndex: integer('chunk_index').notNull(),
  locale: localeEnum('locale').default('en').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull()
}, (table) => {
  return {
    // Indexes on vectors require using specific operators (like vector_cosine_ops)
    embeddingIndex: index('embedding_idx').on(table.embedding)
  };
});

// 4. Deployed Agents Table
export const deployedAgents = pgTable('deployed_agents', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  name: text('name').notNull(),
  systemPrompt: text('system_prompt'),
  enabledPlatforms: text('enabled_platforms').array(),
  deploymentIds: jsonb('deployment_ids'),
  status: agentStatusEnum('status').default('deploying').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
});

// 5. API Usage Logs Table
export const apiUsageLogs = pgTable('api_usage_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  apiProvider: text('api_provider').notNull(),
  tokensUsed: integer('tokens_used').notNull(),
  costUsd: text('cost_usd').notNull(),
  status: text('status').notNull(),
  errorDetails: text('error_details'),
  timestamp: timestamp('timestamp').defaultNow().notNull()
});

// 6. User API Keys Table
export const userApiKeys = pgTable('user_api_keys', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  provider: text('provider').notNull(),
  encryptedKey: text('encrypted_key').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
});

// 7. Leads Table
export const leads = pgTable('leads', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  email: text('email'),
  wechatId: text('wechat_id'),
  domain: text('domain').notNull(),
  scanScore: doublePrecision('scan_score').notNull(),
  industry: text('industry').notNull(),
  source: text('source').default('seo-scanner').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull()
});
