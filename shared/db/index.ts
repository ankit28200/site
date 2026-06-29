import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

// Secure connection string, parsed on the server only
const connectionString = process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/plg';

// Max 10 connection pools for high concurrency throughput
const client = postgres(connectionString, { max: 10 });

export const db = drizzle(client, { schema });
export * from './schema';
