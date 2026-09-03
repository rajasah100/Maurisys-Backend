const { RecursiveCharacterTextSplitter } = require('@langchain/textsplitters');
const KnowledgeChunk = require('../../models/KnowledgeChunk');
const { getEmbeddings } = require('./embeddings');
const corpus = require('./corpus');
const { buildCorpus } = corpus;

/**
 * Chunk -> embed -> upsert.
 *
 * Never call this from a request handler: embedding the full corpus takes
 * minutes and Vercel caps invocation time. Run it from scripts/reindex.js, a
 * cron job, or a background task.
 */

// Only long-form sources (blog posts) get split. Everything else is a short
// record that retrieves better as one coherent chunk than as fragments.
const splitter = new RecursiveCharacterTextSplitter({
  chunkSize: 1000,
  chunkOverlap: 150,
});

const EMBED_BATCH_SIZE = 50;

/** Expands corpus entries into final, embeddable chunks. */
const toChunks = async (entries) => {
  const chunks = [];
  for (const entry of entries) {
    if (entry.splittable && entry.text.length > 1200) {
      const parts = await splitter.splitText(entry.text);
      parts.forEach((part, i) => {
        chunks.push({
          ...entry,
          // Keep the title on every fragment so an isolated middle chunk still
          // says what it belongs to.
          text: i === 0 ? part : `${entry.title}\n${part}`,
          splittable: undefined,
        });
      });
    } else {
      chunks.push({ ...entry, splittable: undefined });
    }
  }
  return chunks;
};

const embedInBatches = async (texts) => {
  const embeddings = getEmbeddings();
  const vectors = [];
  for (let i = 0; i < texts.length; i += EMBED_BATCH_SIZE) {
    const batch = texts.slice(i, i + EMBED_BATCH_SIZE);
    const result = await embeddings.embedDocuments(batch);
    vectors.push(...result);
  }
  return vectors;
};

/** Full rebuild. Replaces the entire collection. */
const reindexAll = async ({ onProgress = () => {} } = {}) => {
  const entries = await buildCorpus();
  onProgress(`corpus: ${entries.length} entries`);

  const chunks = await toChunks(entries);
  onProgress(`chunks: ${chunks.length} after splitting`);

  const vectors = await embedInBatches(chunks.map((c) => c.text));
  onProgress(`embedded: ${vectors.length} vectors (dim ${vectors[0]?.length})`);

  const docs = chunks.map((c, i) => ({
    text: c.text,
    embedding: vectors[i],
    sourceType: c.sourceType,
    sourceId: c.sourceId || null,
    sourceKey: c.sourceKey || null,
    title: c.title || '',
    url: c.url || '',
  }));

  // Swap rather than delete-then-insert-with-a-gap: build first, then replace,
  // so a failure part-way leaves the old index serving.
  await KnowledgeChunk.deleteMany({});
  await KnowledgeChunk.insertMany(docs);

  onProgress(`indexed: ${docs.length} chunks`);
  return { chunks: docs.length, dimension: vectors[0]?.length ?? 0 };
};

// sourceType -> the corpus builder that produces every chunk of that type.
const BUILDERS = {
  service: corpus.buildServices,
  product: corpus.buildProducts,
  portfolio: corpus.buildPortfolio,
  blog: corpus.buildBlogs,
  team: corpus.buildTeam,
  partner: corpus.buildPartners,
  review: corpus.buildReviews,
};

/**
 * Rebuilds every chunk of one content type.
 *
 * Per-TYPE rather than per-document on purpose: the corpus contains aggregate
 * chunks (the team roster, the services list) that summarise all rows of a
 * type, so editing one team member changes the roster too. Rebuilding just the
 * edited document would leave the roster stating a stale count.
 *
 * Cost is one embedding request regardless of row count — embedDocuments
 * batches — so this is cheap enough to run from a mongoose hook.
 */
const reindexType = async (sourceType) => {
  const builder = BUILDERS[sourceType];
  if (!builder) throw new Error(`No corpus builder for "${sourceType}"`);

  const entries = await builder();
  const chunks = await toChunks(entries);

  if (!chunks.length) {
    await KnowledgeChunk.deleteMany({ sourceType });
    return { sourceType, chunks: 0 };
  }

  const vectors = await embedInBatches(chunks.map((c) => c.text));

  await KnowledgeChunk.deleteMany({ sourceType });
  await KnowledgeChunk.insertMany(
    chunks.map((c, i) => ({
      text: c.text,
      embedding: vectors[i],
      sourceType: c.sourceType,
      sourceId: c.sourceId || null,
      sourceKey: c.sourceKey || null,
      title: c.title || '',
      url: c.url || '',
    }))
  );
  return { sourceType, chunks: chunks.length };
};

/**
 * Re-embed a single record after an admin edit. Cheap — one or a few
 * embedding calls — so it is safe to run from a mongoose hook.
 */
const reindexOne = async (sourceType, sourceId, entries) => {
  const chunks = await toChunks(entries);
  await KnowledgeChunk.deleteMany({ sourceType, sourceId });
  if (!chunks.length) return { chunks: 0 };

  const vectors = await embedInBatches(chunks.map((c) => c.text));
  await KnowledgeChunk.insertMany(
    chunks.map((c, i) => ({
      text: c.text,
      embedding: vectors[i],
      sourceType: c.sourceType,
      sourceId: c.sourceId || null,
      sourceKey: c.sourceKey || null,
      title: c.title || '',
      url: c.url || '',
    }))
  );
  return { chunks: chunks.length };
};

module.exports = { reindexAll, reindexOne, reindexType, toChunks };
