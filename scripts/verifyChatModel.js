require('dotenv').config();

/**
 * Sends one real message through whatever chat provider .env selects, so a
 * provider switch is proven before it reaches the site.
 *
 *   node scripts/verifyChatModel.js
 *
 * Covers connectivity, auth, the model ID, and — the part that actually breaks
 * on a weaker model — whether it can still return the strict JSON that
 * services/quote/extract.js parses for quote requirements. A model that fails
 * the JSON probe is usable but will degrade every quote request to plain Q&A.
 *
 * Embeddings are Gemini-only and are not exercised here; use
 * scripts/verifyModels.js for those.
 */

const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { getLLM, CHAT_MODEL, PROVIDER } = require('../services/rag/chatModel');
const { buildExtractionPrompt, parseExtraction } = require('../services/quote/extract');

const textOf = (res) =>
  typeof res.content === 'string'
    ? res.content
    : (res.content || []).map((c) => c.text || '').join('');

const run = async () => {
  console.log(`Provider : ${PROVIDER}`);
  console.log(`Model    : ${CHAT_MODEL || '(unset)'}`);
  if (PROVIDER === 'openai-compatible') {
    console.log(`Base URL : ${process.env.LLM_BASE_URL}`);
  }
  console.log('');

  let llm;
  try {
    llm = getLLM();
  } catch (error) {
    console.error(`Config error: ${error.message}`);
    process.exit(1);
  }

  // 1. Round trip.
  let reply;
  try {
    const res = await llm.invoke([
      { role: 'system', content: 'Reply with exactly the word: pong' },
      { role: 'user', content: 'ping' },
    ]);
    reply = textOf(res).trim();
  } catch (error) {
    console.error(`Chat call FAILED: ${error.message}`);
    console.error(
      '\nCheck the API key, the base URL (it should end at /v1, with no ' +
        'trailing /chat/completions), and that the model ID is spelled the way ' +
        'the provider lists it.'
    );
    process.exit(1);
  }
  console.log(`Round trip : OK — model said "${reply}"`);

  // 2. JSON extraction, the one capability the graph actually depends on.
  // buildExtractionPrompt() reads the admin-editable pricing rows, so this
  // half needs the database.
  try {
    await connectDB();
    const res = await llm.invoke([
      { role: 'system', content: await buildExtractionPrompt() },
      { role: 'user', content: 'I need a 5 page business website with a blog.' },
    ]);
    const parsed = parseExtraction(textOf(res));
    if (parsed) {
      console.log(`Extraction : OK — intent "${parsed.intent}"`);
    } else {
      console.log('Extraction : WEAK — reply was not parseable JSON.');
      console.log('             Quote requests will fall back to plain Q&A.');
      console.log(`             Raw reply: ${textOf(res).slice(0, 300)}`);
    }
  } catch (error) {
    console.log(`Extraction : could not test — ${error.message}`);
  }

  console.log('\nDone.');
  await mongoose.disconnect();
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
