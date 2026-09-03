const PricingRule = require('../../models/PricingRule');

/**
 * Deterministic quote arithmetic.
 *
 * This is the safety boundary of the whole quotation feature: the language
 * model decides *what* the visitor needs (category, quantity, which modifiers
 * apply) and this file decides *what it costs*. No model ever multiplies a
 * number here, so a quote can be wrong about scope but never wrong about
 * arithmetic, and every figure traces back to an admin-editable row.
 *
 * Pure apart from the rate-card read, so it is testable without any API key.
 */

// Nothing below this is worth quoting — it signals a job too small to take on
// rather than a real price. Overridable per deployment.
const MINIMUM_PROJECT_NPR = Number(process.env.MIN_PROJECT_NPR || 20000);

const UNIT_LABELS = {
  fixed: 'project',
  'per-page': 'page',
  'per-screen': 'screen',
  'per-item': 'item',
  'per-month': 'month',
  'per-year': 'year',
  'per-hour': 'hour',
};

/** रु 1,20,000 — lakh grouping, the Nepali/South Asian convention. */
const formatNPR = (amount) =>
  `रु ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(
    Math.round(amount)
  )}`;

/**
 * @param {object} input
 * @param {string} input.category      matches PricingRule.category
 * @param {number} [input.quantity]    pages / screens / months — ignored for 'fixed'
 * @param {string[]} [input.modifiers] modifier keys to apply
 * @param {object} [input.rule]        pre-fetched rule (skips the DB read; used by tests)
 */
const computeQuote = async ({ category, quantity = 1, modifiers = [], rule }) => {
  const found =
    rule || (await PricingRule.findOne({ category, isActive: true }).lean());

  if (!found) {
    return {
      ok: false,
      reason: 'unknown-category',
      message:
        'That is not something we have a standard rate for. The team can advise directly.',
    };
  }

  if (found.requiresConsultation) {
    return {
      ok: false,
      reason: 'requires-consultation',
      label: found.label,
      message:
        'This one needs a proper conversation before we can put a number on it.',
    };
  }

  // Quantity only multiplies per-unit rates; a fixed-price job is a fixed price.
  const qty = found.unit === 'fixed' ? 1 : Math.max(1, Math.floor(quantity) || 1);

  let min = found.minPrice * qty;
  let max = found.maxPrice * qty;

  const applied = [];
  for (const key of modifiers) {
    const mod = (found.modifiers || []).find((m) => m.key === key);
    if (!mod) continue;
    if (mod.type === 'multiplier') {
      min *= mod.value;
      max *= mod.value;
    } else {
      min += mod.value;
      max += mod.value;
    }
    applied.push(mod);
  }

  // Guard against a mis-entered row where max < min.
  if (max < min) [min, max] = [max, min];

  const belowMinimum = max < MINIMUM_PROJECT_NPR;

  return {
    ok: true,
    category: found.category,
    label: found.label,
    unit: found.unit,
    unitLabel: UNIT_LABELS[found.unit] || 'project',
    quantity: qty,
    minTotal: Math.round(min),
    maxTotal: Math.round(max),
    currency: 'NPR',
    formatted: `${formatNPR(min)} – ${formatNPR(max)}`,
    timeline: found.typicalTimeline || '',
    appliedModifiers: applied.map((m) => m.label),
    belowMinimum,
    // Shown verbatim to the visitor — a quote from a bot is an estimate, and
    // saying so plainly is what keeps it from being read as a commitment.
    disclaimer:
      'This is an indicative estimate based on typical projects, not a formal quote. The final price depends on your exact requirements and is confirmed after a free consultation.',
    breakdown: [
      {
        item: found.label,
        base: `${formatNPR(found.minPrice)} – ${formatNPR(found.maxPrice)}`,
        unit: UNIT_LABELS[found.unit] || 'project',
        quantity: qty,
      },
      ...applied.map((m) => ({
        item: m.label,
        effect:
          m.type === 'multiplier'
            ? `×${m.value}`
            : `+${formatNPR(m.value)}`,
      })),
    ],
  };
};

/** Categories the bot is allowed to quote — used to constrain extraction. */
const listCategories = async () => {
  const rules = await PricingRule.find({ isActive: true })
    .sort({ order: 1 })
    .lean();
  return rules.map((r) => ({
    category: r.category,
    label: r.label,
    unit: r.unit,
    requiresConsultation: r.requiresConsultation,
    modifiers: (r.modifiers || []).map((m) => ({ key: m.key, label: m.label })),
  }));
};

module.exports = { computeQuote, listCategories, formatNPR, MINIMUM_PROJECT_NPR };
