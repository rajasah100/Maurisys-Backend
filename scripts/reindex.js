require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { reindexAll } = require('../services/rag/ingest');
const { getExpectedDimension, EMBED_MODEL } = require('../services/rag/embeddings');

/**
 * Rebuilds the chatbot knowledge index.
 *
 *   node scripts/reindex.js
 *
 * Run after seeding, after bulk content changes, or whenever the index drifts.
 * Takes minutes on a large corpus — never call this from a request handler.
 */

const run = async () => {
  await connectDB();

  console.log(`Embedding model: ${EMBED_MODEL}`);
  const t0 = Date.now();

  const { chunks, dimension } = await reindexAll({
    onProgress: (msg) => console.log(`  ${msg}`),
  });

  const expected = getExpectedDimension();
  if (expected && dimension !== expected) {
    console.warn(
      `\nWARNING: embedding dimension is ${dimension}, expected ${expected} for ${EMBED_MODEL}.`
    );
  }

  console.log(
    `\nDone: ${chunks} chunks, dimension ${dimension}, in ${(
      (Date.now() - t0) / 1000
    ).toFixed(1)}s`
  );
  console.log(
    `\nThe Atlas vector index must declare numDimensions: ${dimension}`
  );

  await mongoose.disconnect();
  process.exit(0);
};

run().catch(async (error) => {
  console.error(`Reindex failed: ${error.message}`);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
