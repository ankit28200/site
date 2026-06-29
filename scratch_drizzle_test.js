const { db } = require('./shared/db/index.js');
const { knowledgeChunks } = require('./shared/db/schema.js');

async function test() {
  try {
    const mockVector = new Array(1536).fill(0).map(() => Math.random());
    console.log('Inserting via Drizzle...');
    await db.insert(knowledgeChunks).values({
      userId: '00000000-0000-0000-0000-000000000000',
      sourceUrl: 'http://test-drizzle.com',
      content: 'test drizzle content',
      embedding: mockVector,
      chunkIndex: 10,
      locale: 'en'
    });
    console.log('✅ Drizzle insert succeeded!');
  } catch (err) {
    console.error('❌ Drizzle insert failed!');
    console.error('Error message:', err.message);
    if (err.cause) {
      console.error('Postgres Cause details:', {
        message: err.cause.message,
        code: err.cause.code,
        severity: err.cause.severity,
        detail: err.cause.detail,
        hint: err.cause.hint,
        position: err.cause.position,
      });
    } else {
      console.error('No cause:', err);
    }
  }
}

test();
