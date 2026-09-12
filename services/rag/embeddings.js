const { GoogleGenerativeAIEmbeddings } = require('@langchain/google-genai');

/**
 * Google embedding client.
 *
 * IMPORTANT — the dimension is a one-way commitment. It is baked into the Atlas
 * Vector Search index definition, so changing GEMINI_EMBED_MODEL later means
 * dropping the index, re-creating it with the new numDimensions, and
 * re-embedding the whole corpus. Verify the model exists and confirm its
 * dimension with `node scripts/verifyModels.js` before the first index build.
 */

const EMBED_MODEL = process.env.GEMINI_EMBED_MODEL || 'gemini-embedding-2';

// Dimensions per model, used to validate the Atlas index matches reality.
// Measured against the live API (scripts/verifyModels.js + an embed probe),
// not assumed — the older text-embedding-004 is not available on this key.
const KNOWN_DIMENSIONS = {
  'gemini-embedding-2': 3072,
  'gemini-embedding-2-preview': 3072,
  'gemini-embedding-001': 3072,
};

let client;

const getEmbeddings = () => {
  if (!process.env.GOOGLE_API_KEY) {
    throw new Error(
      'GOOGLE_API_KEY is not set — required for embeddings. Embeddings stay ' +
        'on Gemini even when LLM_PROVIDER points chat elsewhere, because the ' +
        'vector dimension is fixed by the Atlas index.'
    );
  }
  if (!client) {
    client = new GoogleGenerativeAIEmbeddings({
      apiKey: process.env.GOOGLE_API_KEY,
      model: EMBED_MODEL,
    });
  }
  return client;
};

const getExpectedDimension = () => KNOWN_DIMENSIONS[EMBED_MODEL] || null;

module.exports = { getEmbeddings, getExpectedDimension, EMBED_MODEL };
