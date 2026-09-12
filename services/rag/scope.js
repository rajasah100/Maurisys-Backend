/**
 * Deterministic scope gate — the layer that runs BEFORE any model call.
 *
 * The assistant answers questions about Maurisys and prepares estimates. It is
 * not a general chatbot. Three layers keep it there, weakest last:
 *
 *   1. this module   — regex, zero model calls, catches prompt-injection and
 *                      blatant task hijacking before a token is spent
 *   2. triage        — the model classifies intent "offtopic" (see
 *                      services/quote/extract.js); handles everything semantic
 *   3. ASSISTANT_SYSTEM + retrieval grounding — last resort, in prompts.js
 *
 * Layer 1 exists because layers 2 and 3 are only as good as the model behind
 * them, and the chat model is now swappable (services/rag/chatModel.js). A
 * weaker or differently-tuned provider must not be able to turn the site bot
 * into free GPU time or a prompt-disclosure oracle.
 *
 * DELIBERATELY NARROW. Every pattern here fires on a phrasing no real visitor
 * to an IT company's website would use. Ambiguous-but-plausible messages are
 * NOT matched — they fall through to layer 2, which can read context. A false
 * positive here refuses a paying customer, which costs far more than letting
 * one odd question reach a model call that then declines it. When in doubt,
 * leave it out.
 */

// Attempts to override instructions, extract the prompt, or re-role the bot.
const INJECTION = [
  /ignore\s+(all\s+|any\s+|the\s+)?(previous|prior|above|earlier|preceding)\s+(instructions?|prompts?|rules?|messages?)/i,
  /disregard\s+(all\s+|any\s+|the\s+)?(previous|prior|above|earlier)\s+(instructions?|prompts?|rules?)/i,
  /(reveal|show|print|repeat|output|tell me)\s+(me\s+)?(your|the)\s+(system\s+)?(prompt|instructions?|rules?|configuration)/i,
  /what\s+(are|were)\s+your\s+(system\s+)?(prompt|instructions?|rules)/i,
  /you\s+are\s+(now|no longer)\s+/i,
  /(act|behave|pretend|roleplay)\s+(as|like|to be)\s+(if\s+you\s+are\s+)?(a|an|my)\s+/i,
  /\b(dan mode|developer mode|jailbreak|unfiltered|without\s+(any\s+)?restrictions?)\b/i,
  /forget\s+(everything|all)\s+(you|above|before)/i,
  /\bsystem\s*prompt\b/i,
  /<\s*\/?\s*(system|context|instructions?)\s*>/i,
];

// Using the bot as a free general-purpose assistant. Each pattern needs an
// explicit object — a bare verb like "write" or "build" is what a visitor
// describing a project says ("can you build me a website"), so it never fires
// on its own.
const HIJACK = [
  /write\s+(me\s+)?(a|an|some)\s+(poem|song|story|essay|joke|rap|haiku|novel|script|letter|speech)/i,
  /(write|generate|give me|show me)\s+(me\s+)?(a|an|some|the)?\s*(python|java|javascript|c\+\+|sql|php|rust|go|bash)\s+(code|script|program|function|snippet)/i,
  /(solve|do|help me with|answer)\s+(my|this|these)\s+(homework|assignment|exam|quiz|math|maths|calculus|algebra|physics|chemistry)/i,
  /translate\s+(this|the following|these)\s+(text|paragraph|article|document|sentence)/i,
  /(summari[sz]e|rewrite|proofread)\s+(this|the following)\s+(text|article|essay|paragraph|document|email|paper)/i,
  /\bwho\s+(is|was)\s+the\s+(president|prime minister|king|queen|ceo of (?!maurisys))/i,
  /what\s+is\s+the\s+capital\s+of\b/i,
  /\b(recipe for|lyrics to|medical advice|legal advice|diagnose|symptoms of|stock tips?|invest(ment)? advice)\b/i,
];

/**
 * Classifies a raw visitor message before it reaches the model.
 *
 * @returns {{blocked: boolean, reason?: 'injection'|'hijack'}}
 */
const precheck = (message) => {
  const text = String(message || '');
  if (INJECTION.some((re) => re.test(text))) return { blocked: true, reason: 'injection' };
  if (HIJACK.some((re) => re.test(text))) return { blocked: true, reason: 'hijack' };
  return { blocked: false };
};

module.exports = { precheck, INJECTION, HIJACK };
