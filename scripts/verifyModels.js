require('dotenv').config();

/**
 * Confirms the configured Gemini model IDs actually exist before they get
 * hardcoded into the app, and reports the embedding dimension that the Atlas
 * vector index must be created with.
 *
 *   node scripts/verifyModels.js
 */

const CHAT_MODEL = process.env.GEMINI_CHAT_MODEL || '(unset)';
const EMBED_MODEL = process.env.GEMINI_EMBED_MODEL || 'text-embedding-004';

const run = async () => {
  const key = process.env.GOOGLE_API_KEY;
  if (!key) {
    console.error('GOOGLE_API_KEY is not set in .env — cannot verify models.');
    process.exit(1);
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?key=${key}&pageSize=200`
  );
  if (!res.ok) {
    console.error(`Model list failed: ${res.status} ${await res.text()}`);
    process.exit(1);
  }

  const { models = [] } = await res.json();
  const names = models.map((m) => m.name.replace(/^models\//, ''));

  const generation = models.filter((m) =>
    m.supportedGenerationMethods?.includes('generateContent')
  );
  const embedding = models.filter((m) =>
    m.supportedGenerationMethods?.some((s) => /embed/i.test(s))
  );

  console.log('=== Chat-capable models available to this key ===');
  generation.forEach((m) =>
    console.log(`  ${m.name.replace(/^models\//, '')}`)
  );

  console.log('\n=== Embedding models ===');
  embedding.forEach((m) => {
    const dim = m.outputDimension ? ` (dim ${m.outputDimension})` : '';
    console.log(`  ${m.name.replace(/^models\//, '')}${dim}`);
  });

  console.log('\n=== Configured ===');
  const chatOk = names.includes(CHAT_MODEL);
  const embedOk = names.includes(EMBED_MODEL);
  console.log(
    `  GEMINI_CHAT_MODEL  = ${CHAT_MODEL}  ${chatOk ? 'OK' : 'NOT FOUND'}`
  );
  console.log(
    `  GEMINI_EMBED_MODEL = ${EMBED_MODEL}  ${embedOk ? 'OK' : 'NOT FOUND'}`
  );

  if (embedOk) {
    const m = models.find(
      (x) => x.name.replace(/^models\//, '') === EMBED_MODEL
    );
    if (m?.outputDimension) {
      console.log(
        `\n  Atlas vector index numDimensions must be: ${m.outputDimension}`
      );
    }
  }

  if (!chatOk || !embedOk) {
    console.log('\nPick an available ID from the lists above and set it in .env.');
    process.exit(1);
  }
};

run().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
