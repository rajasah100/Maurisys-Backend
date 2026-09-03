require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { search } = require('../services/rag/vectorStore');

/**
 * Retrieval smoke test — inspect what the bot would actually see.
 *
 *   node scripts/query.js "do you build mobile apps?"
 *   node scripts/query.js            # runs the default battery
 *
 * Use this to tune the score floor before wiring up any model. If the chunks
 * coming back here are wrong, no amount of prompting will fix the answers.
 */

const DEFAULT_QUERIES = [
  'do you build mobile apps?',
  'how much does a website cost?',
  'who is on your team?',
  'how do I contact you?',
  'what technologies do you use?',
  'do you offer legal advice?', // expected: nothing above the floor
];

const run = async () => {
  await connectDB();

  const arg = process.argv.slice(2).join(' ').trim();
  const queries = arg ? [arg] : DEFAULT_QUERIES;

  for (const q of queries) {
    const hits = await search(q, { k: 4, minScore: 0 }); // no floor: show raw scores
    console.log(`\n"${q}"`);
    if (!hits.length) {
      console.log('   (nothing returned)');
      continue;
    }
    hits.forEach((h) => {
      console.log(
        `   ${h.score.toFixed(3)}  [${h.sourceType}] ${h.title} — ${h.url}`
      );
      console.log(`          ${h.text.replace(/\s+/g, ' ').slice(0, 100)}...`);
    });
  }

  console.log('\nTune minScore in services/rag/vectorStore.js so the last query');
  console.log('(an off-topic one) falls below the floor while the others clear it.');

  await mongoose.disconnect();
};

run().catch(async (error) => {
  console.error(error.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
