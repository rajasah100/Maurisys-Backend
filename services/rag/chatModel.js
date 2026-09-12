const { ChatGoogleGenerativeAI } = require('@langchain/google-genai');
const { ChatOpenAI } = require('@langchain/openai');

/**
 * The assistant's chat model, behind one factory.
 *
 * Two providers are supported, chosen by LLM_PROVIDER:
 *
 *   google            (default) — Gemini via GOOGLE_API_KEY.
 *   openai-compatible           — any vendor exposing POST /v1/chat/completions
 *                                 with `Authorization: Bearer <key>`, pointed at
 *                                 by LLM_BASE_URL. This is the path for
 *                                 Experiential Labs and similar providers.
 *
 * This only covers CHAT. Embeddings stay on Gemini (services/rag/embeddings.js)
 * because the vector dimension is baked into the Atlas index — see the warning
 * there before touching them. The two are deliberately independent, so chat can
 * move providers without a re-index.
 *
 * graph.js calls this with plain `{role, content}` message arrays and reads back
 * text; it never uses withStructuredOutput or bindTools. Any model that returns
 * text will work — a weaker one degrades the JSON extraction in
 * services/quote/extract.js to normal Q&A, never to a wrong price.
 */

const PROVIDER = (process.env.LLM_PROVIDER || 'google').toLowerCase();

const CHAT_MODEL =
  PROVIDER === 'openai-compatible'
    ? process.env.LLM_CHAT_MODEL
    : process.env.GEMINI_CHAT_MODEL || 'gemini-3.5-flash-lite';

let llm;

const build = () => {
  if (PROVIDER === 'openai-compatible') {
    const missing = ['LLM_BASE_URL', 'LLM_API_KEY', 'LLM_CHAT_MODEL'].filter(
      (k) => !process.env[k]
    );
    if (missing.length) {
      throw new Error(
        `LLM_PROVIDER=openai-compatible requires ${missing.join(', ')} in .env`
      );
    }
    return new ChatOpenAI({
      apiKey: process.env.LLM_API_KEY,
      model: CHAT_MODEL,
      temperature: 0.2, // grounded answers, not creative ones
      maxTokens: 1024,
      configuration: { baseURL: process.env.LLM_BASE_URL },
    });
  }

  if (PROVIDER !== 'google') {
    throw new Error(
      `Unknown LLM_PROVIDER "${PROVIDER}" — expected "google" or "openai-compatible".`
    );
  }

  if (!process.env.GOOGLE_API_KEY) {
    throw new Error('GOOGLE_API_KEY is not set');
  }
  return new ChatGoogleGenerativeAI({
    apiKey: process.env.GOOGLE_API_KEY,
    model: CHAT_MODEL,
    temperature: 0.2,
    maxOutputTokens: 1024,
  });
};

const getLLM = () => {
  if (!llm) llm = build();
  return llm;
};

module.exports = { getLLM, CHAT_MODEL, PROVIDER };
