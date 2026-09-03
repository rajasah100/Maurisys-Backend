require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { getExpectedDimension, EMBED_MODEL } = require('../services/rag/embeddings');

/**
 * Creates (or reports on) the Atlas Vector Search index the chatbot retrieves
 * through.
 *
 *   node scripts/createVectorIndex.js
 *
 * Atlas builds the index asynchronously — it is queryable only once status
 * reaches READY. Re-run to check progress. If the driver cannot manage search
 * indexes on this cluster tier, the script prints the exact JSON to paste into
 * Atlas UI -> Atlas Search -> Create Search Index -> JSON Editor.
 */

const INDEX_NAME = process.env.VECTOR_INDEX_NAME || 'knowledge_vector_index';
const COLLECTION = 'knowledgechunks';

const definition = {
  fields: [
    {
      type: 'vector',
      path: 'embedding',
      numDimensions: getExpectedDimension() || 3072,
      similarity: 'cosine',
    },
    { type: 'filter', path: 'sourceType' },
  ],
};

const run = async () => {
  await connectDB();
  const col = mongoose.connection.db.collection(COLLECTION);

  const count = await col.countDocuments();
  console.log(`Collection "${COLLECTION}": ${count} documents`);
  console.log(`Embedding model: ${EMBED_MODEL} (${definition.fields[0].numDimensions} dims)\n`);

  try {
    const existing = await col.listSearchIndexes().toArray();
    const match = existing.find((i) => i.name === INDEX_NAME);

    if (match) {
      console.log(`Index "${INDEX_NAME}" already exists — status: ${match.status}`);
      if (match.status !== 'READY') {
        console.log('Still building. Re-run this script in a minute to check.');
      } else {
        console.log('Ready to query.');
      }
      await mongoose.disconnect();
      return;
    }

    await col.createSearchIndex({
      name: INDEX_NAME,
      type: 'vectorSearch',
      definition,
    });
    console.log(`Created "${INDEX_NAME}". Atlas is building it now.`);
    console.log('Re-run this script to check for status READY.');
  } catch (error) {
    console.error(`Could not create the index automatically: ${error.message}\n`);
    console.log('Create it manually instead:');
    console.log('  Atlas UI -> your cluster -> Atlas Search -> Create Search Index');
    console.log('  -> Vector Search -> JSON Editor');
    console.log(`  Database/collection: <your db>.${COLLECTION}`);
    console.log(`  Index name: ${INDEX_NAME}\n`);
    console.log(JSON.stringify(definition, null, 2));
  }

  await mongoose.disconnect();
};

run().catch(async (error) => {
  console.error(error.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
