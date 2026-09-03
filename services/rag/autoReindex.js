/**
 * Keeps the chatbot's knowledge index in step with content edits.
 *
 * Attach to a model with attachAutoReindex(schema, 'service'). Every create,
 * update or delete then rebuilds that content type's chunks in the background.
 *
 * WHY BOTH save AND findOneAndUpdate: the admin update controllers all use
 * findByIdAndUpdate, which bypasses document middleware entirely. Registering
 * only post('save') would silently work for the seeder and never fire for a
 * single admin edit — the most confusing possible failure, because the bot
 * would look correct right after seeding and drift the moment anyone edits.
 *
 * Re-indexing is fire-and-forget: an admin saving a service should not wait on
 * an embedding round-trip, and a failed re-index must not fail their save. The
 * cost is that failures are only visible in logs, so the admin Dashboard shows
 * the last-indexed time as a manual check, with a Rebuild button beside it.
 */

let ingest;
const getIngest = () => {
  // Lazy: models load before services, and requiring ingest at module scope
  // creates a cycle (ingest -> corpus -> models -> autoReindex -> ingest).
  if (!ingest) ingest = require('./ingest');
  return ingest;
};

// Coalesce bursts: seeding or a bulk edit fires many hooks at once, and each
// one would otherwise trigger a full rebuild of that type. Waiting briefly
// collapses them into a single re-index.
const pending = new Map();
const DEBOUNCE_MS = Number(process.env.REINDEX_DEBOUNCE_MS || 3000);

const scheduleReindex = (sourceType) => {
  // Escape hatch for seeding and tests, where a full rebuild is run afterwards.
  if (process.env.DISABLE_AUTO_REINDEX === 'true') return;
  if (!process.env.GOOGLE_API_KEY) return; // no key: nothing to embed with

  if (pending.has(sourceType)) clearTimeout(pending.get(sourceType));

  const timer = setTimeout(async () => {
    pending.delete(sourceType);
    try {
      const { chunks } = await getIngest().reindexType(sourceType);
      console.log(`[reindex] ${sourceType}: ${chunks} chunks`);
    } catch (error) {
      console.error(`[reindex] ${sourceType} FAILED: ${error.message}`);
    }
  }, DEBOUNCE_MS);

  // Don't hold a CLI script open waiting on a debounce — scripts run a full
  // rebuild of their own anyway. Servers are kept alive by their listener.
  if (typeof timer.unref === 'function') timer.unref();

  pending.set(sourceType, timer);
};

const attachAutoReindex = (schema, sourceType) => {
  // Document middleware — new Model()/save(), and the seeder.
  schema.post('save', function () {
    scheduleReindex(sourceType);
  });

  // Query middleware — every admin edit goes through these.
  schema.post('findOneAndUpdate', function () {
    scheduleReindex(sourceType);
  });
  schema.post('findOneAndDelete', function () {
    scheduleReindex(sourceType);
  });
  schema.post('deleteOne', function () {
    scheduleReindex(sourceType);
  });

  // Bulk paths used by the seeder.
  schema.post('insertMany', function () {
    scheduleReindex(sourceType);
  });
  schema.post('deleteMany', function () {
    scheduleReindex(sourceType);
  });
};

module.exports = { attachAutoReindex, scheduleReindex };
