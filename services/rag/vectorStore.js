const mongoose = require('mongoose');
const { getEmbeddings } = require('./embeddings');

/**
 * Retrieval over the KnowledgeChunk collection via Atlas Vector Search.
 *
 * This talks to the $vectorSearch aggregation stage directly rather than going
 * through @langchain/mongodb: that package (1.3.0) reaches for `collection.db.client`,
 * which the mongodb 7.x driver no longer exposes, so it throws on construction.
 * The aggregation is the stable, documented interface and is barely more code.
 *
 * Reuses the mongoose connection rather than opening its own client — on
 * serverless a second connection pool per invocation is what exhausts the
 * Atlas connection limit.
 */

const INDEX_NAME = process.env.VECTOR_INDEX_NAME || 'knowledge_vector_index';
const COLLECTION = 'knowledgechunks';

const getCollection = () => mongoose.connection.db.collection(COLLECTION);

/**
 * Similarity search with a coarse relevance floor.
 *
 * Scores are Atlas's normalised cosine similarity in [0, 1], but with
 * gemini-embedding-2 they sit in a narrow band: measured on this corpus,
 * genuinely relevant hits score 0.80-0.91 while a deliberately off-topic query
 * ("do you offer legal advice?") still scores 0.78-0.81. The bands overlap, so
 * NO threshold cleanly separates them — set it high enough to reject the
 * off-topic query and it also drops legitimate hits.
 *
 * The floor is therefore only a cheap coarse filter. The real relevance
 * decision is the LLM grading node in graph.js, which is what actually gates
 * the "I don't know" path. Do not raise this expecting it to do that job.
 */
const search = async (query, { k = 6, minScore = 0.7, sourceType } = {}) => {
  const queryVector = await getEmbeddings().embedQuery(query);

  const stage = {
    index: INDEX_NAME,
    path: 'embedding',
    queryVector,
    // Atlas recommends over-fetching candidates for recall, then trimming.
    numCandidates: Math.max(k * 10, 100),
    limit: k,
  };
  if (sourceType) stage.filter = { sourceType: { $eq: sourceType } };

  const results = await getCollection()
    .aggregate([
      { $vectorSearch: stage },
      {
        $project: {
          _id: 0,
          text: 1,
          sourceType: 1,
          title: 1,
          url: 1,
          score: { $meta: 'vectorSearchScore' },
        },
      },
    ])
    .toArray();

  return results.filter((r) => r.score >= minScore);
};

module.exports = { search, INDEX_NAME, COLLECTION };
