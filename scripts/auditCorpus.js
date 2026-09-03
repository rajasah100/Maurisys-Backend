require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { buildCorpus } = require('../services/rag/corpus');
const Contact = require('../models/Contact');
const User = require('../models/User');
const Blog = require('../models/Blog');
const Review = require('../models/Review');

/**
 * Asserts the corpus never leaks private data.
 *
 * This is the check that must not fail: anything in the corpus can be extracted
 * by an anonymous visitor asking the bot for it. Run after any change to
 * corpus.js, and before deploying.
 *
 *   node scripts/auditCorpus.js
 */

const fail = [];
const pass = [];
const check = (label, ok, detail = '') =>
  (ok ? pass : fail).push(detail ? `${label} — ${detail}` : label);

const run = async () => {
  await connectDB();

  const corpus = await buildCorpus();
  const blob = corpus.map((c) => c.text).join('\n').toLowerCase();

  console.log(`Corpus: ${corpus.length} chunks from ${
    new Set(corpus.map((c) => c.sourceType)).size
  } source types\n`);

  // --- Contact submissions: names, emails, phones, enquiry text ---
  const contacts = await Contact.find().lean();
  const leakedContacts = contacts.filter(
    (c) =>
      (c.email && blob.includes(c.email.toLowerCase())) ||
      (c.message && c.message.length > 25 &&
        blob.includes(c.message.slice(0, 25).toLowerCase()))
  );
  check(
    'Contact submissions excluded',
    leakedContacts.length === 0,
    `${contacts.length} records checked, ${leakedContacts.length} leaked`
  );

  // --- User accounts: emails and password hashes ---
  const users = await User.find().select('+password').lean();
  const leakedUsers = users.filter(
    (u) =>
      (u.email && blob.includes(u.email.toLowerCase())) ||
      (u.password && blob.includes(u.password.toLowerCase()))
  );
  check(
    'User accounts excluded',
    leakedUsers.length === 0,
    `${users.length} accounts checked, ${leakedUsers.length} leaked`
  );

  // --- Unpublished blog drafts ---
  const drafts = await Blog.find({ isPublished: false }).lean();
  const leakedDrafts = drafts.filter((b) =>
    corpus.some((c) => String(c.sourceId) === String(b._id))
  );
  check(
    'Unpublished blog drafts excluded',
    leakedDrafts.length === 0,
    `${drafts.length} drafts checked, ${leakedDrafts.length} leaked`
  );

  // --- Unapproved (unmoderated) reviews ---
  const pending = await Review.find({ isApproved: false }).lean();
  const leakedPending = pending.filter((r) =>
    corpus.some((c) => String(c.sourceId) === String(r._id))
  );
  check(
    'Pending reviews excluded',
    leakedPending.length === 0,
    `${pending.length} pending checked, ${leakedPending.length} leaked`
  );

  // --- Reviewer emails (record is public; the email address is not) ---
  const approved = await Review.find({ isApproved: true }).lean();
  const leakedReviewerEmails = approved.filter(
    (r) => r.email && blob.includes(r.email.toLowerCase())
  );
  check(
    'Reviewer emails excluded',
    leakedReviewerEmails.length === 0,
    `${approved.length} approved reviews checked, ${leakedReviewerEmails.length} leaked an email`
  );

  // --- Structural: no chunk may claim a private source type ---
  const forbidden = corpus.filter((c) =>
    ['contact', 'user', 'pricing'].includes(c.sourceType)
  );
  check('No private source types present', forbidden.length === 0);

  console.log('PASS');
  pass.forEach((p) => console.log(`  ✓ ${p}`));
  if (fail.length) {
    console.log('\nFAIL');
    fail.forEach((f) => console.log(`  ✗ ${f}`));
  }

  await mongoose.disconnect();
  process.exit(fail.length ? 1 : 0);
};

run().catch(async (error) => {
  console.error('Audit error:', error.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
