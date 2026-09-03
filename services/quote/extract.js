const { listCategories } = require('./computeQuote');

/**
 * Turns a conversation into structured quote requirements in ONE model call.
 *
 * The original design used separate calls for intent routing and requirement
 * extraction. At ~4 calls per quote message that blows Gemini's free-tier
 * ceiling (15 requests/minute for the whole project) with two concurrent
 * visitors, so routing, extraction and the follow-up question are folded into
 * a single structured response here. See the call-budget note in
 * services/rag/graph.js before adding another.
 *
 * The model chooses a category and quantity; it never produces a price.
 */

const buildExtractionPrompt = async () => {
  const categories = await listCategories();

  const catalogue = categories
    .map((c) => {
      const mods = c.modifiers.length
        ? ` | modifiers: ${c.modifiers.map((m) => m.key).join(', ')}`
        : '';
      const unit = c.unit === 'fixed' ? '' : ` | quantity means: ${c.unit.replace('per-', '')}s`;
      return `- ${c.category}: ${c.label}${unit}${mods}`;
    })
    .join('\n');

  return `You help a visitor get a price estimate from an IT company in Nepal.

Decide what they need from the categories below and reply with ONLY a JSON object, no markdown fences, no commentary.

CATEGORIES
${catalogue}

JSON shape:
{
  "intent": "quote" | "question",
  "category": "<one category id above, or null if unclear>",
  "quantity": <number, or null>,
  "modifiers": ["<modifier key>", ...],
  "requirements": "<one-line summary of what they want built>",
  "needsMoreInfo": true | false,
  "followUpQuestion": "<a single short question, or null>",
  "contact": { "name": "<or null>", "email": "<or null>", "phone": "<or null>" }
}

Rules:
- "intent" is "quote" only if they want a price/cost/estimate, or are describing a project so they can find out what it costs. Otherwise "question".
- Pick the closest category. A shop selling products online is website-ecommerce. An app for both Android and iOS is app-cross-platform.
- "quantity" only matters for per-page / per-screen / per-item / per-month / per-year / per-hour categories. Use null for fixed-price ones.
- Set "needsMoreInfo": true and give ONE followUpQuestion when the category is genuinely ambiguous — e.g. you cannot tell a simple site from an online store, or a single-platform app from cross-platform. Do not ask more than necessary; two rounds of questions is the maximum a visitor tolerates.
- If they have already answered enough to pick a category, set needsMoreInfo to false even if details are missing. Ranges absorb uncertainty.
- Fill "contact" only with details the visitor actually gave in this conversation. Never invent them. If they wrote something like "I'm Ram, ram@x.com", put those in.
- Never output a price.`;
};

/** Parses the model's JSON, tolerating markdown fences. */
const parseExtraction = (raw) => {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
};

module.exports = { buildExtractionPrompt, parseExtraction };
