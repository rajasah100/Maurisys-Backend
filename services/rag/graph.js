const { ChatGoogleGenerativeAI } = require('@langchain/google-genai');
const { StateGraph, Annotation, START, END } = require('@langchain/langgraph');
const { search } = require('./vectorStore');
const { computeQuote } = require('../quote/computeQuote');
const { buildExtractionPrompt, parseExtraction } = require('../quote/extract');
const { captureLead } = require('../quote/captureLead');
const {
  ASSISTANT_SYSTEM,
  CONDENSE_SYSTEM,
  NO_CONTEXT_FALLBACK,
  buildContextBlock,
} = require('./prompts');

/**
 * The site assistant's graph.
 *
 *                    ┌─ question ─> condense -> retrieve -> generate
 *   START -> triage ─┤
 *                    └─ quote ────> (askFollowUp | computeQuote -> presentQuote)
 *
 * BUDGET: at most 2 model calls per message. Gemini's free tier allows 15
 * requests/minute for the whole project, so a third call per turn cuts the
 * site to ~5 messages/minute before everything 429s. `triage` doubles as
 * intent routing AND requirement extraction in one structured call precisely
 * to stay inside that. Do not add per-turn model calls without re-checking
 * the ceiling — and update the global rate limit in routes/chatRoutes.js if
 * the per-message cost changes.
 *
 * SAFETY: the model picks a category and quantity; it never computes a price.
 * computeQuote() does the arithmetic in code from admin-editable rows.
 */

const CHAT_MODEL = process.env.GEMINI_CHAT_MODEL || 'gemini-3.5-flash-lite';

let llm;
const getLLM = () => {
  if (!process.env.GOOGLE_API_KEY) {
    throw new Error('GOOGLE_API_KEY is not set');
  }
  if (!llm) {
    llm = new ChatGoogleGenerativeAI({
      apiKey: process.env.GOOGLE_API_KEY,
      model: CHAT_MODEL,
      temperature: 0.2, // grounded answers, not creative ones
      maxOutputTokens: 1024,
    });
  }
  return llm;
};

const textOf = (res) =>
  typeof res.content === 'string'
    ? res.content
    : (res.content || []).map((c) => c.text || '').join('');

const State = Annotation.Root({
  question: Annotation(),
  history: Annotation({ default: () => [] }),
  intent: Annotation({ default: () => 'question' }),
  extraction: Annotation({ default: () => null }),
  standaloneQuestion: Annotation(),
  docs: Annotation({ default: () => [] }),
  relevant: Annotation({ default: () => false }),
  quote: Annotation({ default: () => null }),
  lastQuote: Annotation({ default: () => null }),
  leadCaptured: Annotation({ default: () => false }),
  answer: Annotation(),
});

/**
 * Routes intent and extracts quote requirements in a single call.
 * Falls back to the question path on any parse failure — a broken extraction
 * should degrade to normal Q&A, never to a wrong price.
 */
const triage = async (state) => {
  const transcript = state.history
    .slice(-6)
    .map((m) => `${m.role}: ${m.content}`)
    .join('\n');

  try {
    const res = await getLLM().invoke([
      { role: 'system', content: await buildExtractionPrompt() },
      {
        role: 'user',
        content: transcript
          ? `Conversation so far:\n${transcript}\n\nLatest message: ${state.question}`
          : state.question,
      },
    ]);
    const parsed = parseExtraction(textOf(res));
    if (!parsed) return { intent: 'question' };
    return { intent: parsed.intent === 'quote' ? 'quote' : 'question', extraction: parsed };
  } catch (error) {
    console.error('Triage failed, falling back to Q&A:', error.message);
    return { intent: 'question' };
  }
};

// --- question path -----------------------------------------------------

/**
 * Rewrites a follow-up into a standalone query. Raw follow-ups embed terribly —
 * "what about the second one?" retrieves nothing useful on its own.
 *
 * Reuses the triage call's `requirements` summary when it has one, which keeps
 * the turn to a single model call.
 */
const condense = async (state) => {
  if (!state.history?.length) return { standaloneQuestion: state.question };

  const summary = state.extraction?.requirements;
  if (summary && summary.length > 8) {
    return { standaloneQuestion: summary };
  }

  const transcript = state.history
    .slice(-6)
    .map((m) => `${m.role}: ${m.content}`)
    .join('\n');
  const res = await getLLM().invoke([
    { role: 'system', content: CONDENSE_SYSTEM },
    { role: 'user', content: `History:\n${transcript}\n\nLatest: ${state.question}` },
  ]);
  return { standaloneQuestion: textOf(res).trim() || state.question };
};

const retrieve = async (state) => ({
  docs: await search(state.standaloneQuestion, { k: 6 }),
});

const generate = async (state) => {
  if (!state.docs.length) return { answer: NO_CONTEXT_FALLBACK, relevant: false };

  const res = await getLLM().invoke([
    { role: 'system', content: ASSISTANT_SYSTEM },
    ...state.history.slice(-6),
    {
      role: 'user',
      content: `${buildContextBlock(state.docs)}\n\nQuestion: ${state.question}`,
    },
  ]);
  const answer = textOf(res).trim();

  // The model was told to decline when context doesn't cover the question.
  // Detect that so we don't attach "sources" to a non-answer.
  const declined =
    /don'?t have that|do not have that|couldn'?t find|can'?t help with that|cannot provide|do not have access|don'?t have access/i.test(
      answer
    );
  return { answer, relevant: !declined };
};

// --- quote path --------------------------------------------------------

/** Asks the single clarifying question triage decided was needed. */
const askFollowUp = async (state) => ({
  answer:
    state.extraction?.followUpQuestion ||
    'Could you tell me a bit more about what you would like built?',
});

/**
 * Computes the estimate. No model involvement — this is the arithmetic
 * boundary that keeps a quote from ever being invented.
 */
const quoteNode = async (state) => {
  const { category, quantity, modifiers } = state.extraction || {};
  const result = await computeQuote({
    category,
    quantity: quantity || 1,
    modifiers: Array.isArray(modifiers) ? modifiers : [],
  });

  if (!result.ok) {
    const message =
      result.reason === 'requires-consultation'
        ? `${result.message} I can pass your details to the team — what is your name and email?`
        : `${result.message} If you share your name and email, someone will get back to you with a proper quote.`;
    return { quote: null, answer: message };
  }

  const lines = [
    `Based on what you've described — ${result.label.toLowerCase()}${
      result.quantity > 1 ? ` (${result.quantity} ${result.unitLabel}s)` : ''
    } — a typical project runs **${result.formatted}**.`,
    result.timeline ? `Timeline: usually ${result.timeline}.` : '',
    result.appliedModifiers.length
      ? `That includes: ${result.appliedModifiers.join(', ')}.`
      : '',
    '',
    result.disclaimer,
    '',
    'Would you like the team to prepare a proper quote? Just share your name and email.',
  ].filter(Boolean);

  return { quote: result, answer: lines.join('\n') };
};

/**
 * Saves the enquiry once the visitor hands over their details.
 *
 * Attaches the estimate they were actually shown (carried in the session), so
 * the team sees the number the visitor is working from rather than guessing.
 */
const captureLeadNode = async (state) => {
  const c = state.extraction?.contact || {};
  const result = await captureLead({
    name: c.name,
    email: c.email,
    phone: c.phone,
    requirements: state.extraction?.requirements,
    quote: state.lastQuote,
  });

  if (!result.ok) {
    return { answer: result.message, leadCaptured: false };
  }
  return {
    answer: `${result.message}${
      state.lastQuote ? ` They'll follow up on the ${state.lastQuote.label.toLowerCase()} estimate.` : ''
    }`,
    leadCaptured: true,
  };
};

// --- wiring ------------------------------------------------------------

const workflow = new StateGraph(State)
  .addNode('triage', triage)
  .addNode('condense', condense)
  .addNode('retrieve', retrieve)
  .addNode('generate', generate)
  .addNode('askFollowUp', askFollowUp)
  .addNode('buildQuote', quoteNode)
  .addNode('captureLead', captureLeadNode)
  .addEdge(START, 'triage')
  .addConditionalEdges(
    'triage',
    (s) => {
      // Details offered mid-conversation take priority over anything else —
      // a visitor who has just typed their email is done browsing.
      const email = s.extraction?.contact?.email;
      if (email && !s.leadCaptured) return 'captureLead';
      if (s.intent !== 'quote') return 'condense';
      // Only ask a follow-up when the category is genuinely unresolved —
      // an interrogation before any number is the fastest way to lose a lead.
      if (!s.extraction?.category || s.extraction?.needsMoreInfo) return 'askFollowUp';
      return 'buildQuote';
    },
    {
      condense: 'condense',
      askFollowUp: 'askFollowUp',
      buildQuote: 'buildQuote',
      captureLead: 'captureLead',
    }
  )
  .addEdge('condense', 'retrieve')
  .addEdge('retrieve', 'generate')
  .addEdge('generate', END)
  .addEdge('askFollowUp', END)
  .addEdge('buildQuote', END)
  .addEdge('captureLead', END);

const graph = workflow.compile();

/** Runs one turn. History is supplied by the caller (session-backed). */
const ask = async (question, history = [], session = {}) => {
  const result = await graph.invoke({
    question,
    history,
    lastQuote: session.lastQuote || null,
    leadCaptured: session.leadCaptured || false,
  });
  return {
    answer: result.answer,
    sources: result.relevant
      ? result.docs.map((d) => ({ title: d.title, url: d.url, score: d.score }))
      : [],
    intent: result.intent,
    quote: result.quote || null,
    leadCaptured: result.leadCaptured || false,
    standaloneQuestion: result.standaloneQuestion,
    grounded: result.relevant,
  };
};

module.exports = { graph, ask, getLLM, CHAT_MODEL };
