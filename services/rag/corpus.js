const Service = require('../../models/Service');
const Product = require('../../models/Product');
const Portfolio = require('../../models/Portfolio');
const Blog = require('../../models/Blog');
const Team = require('../../models/Team');
const Partner = require('../../models/Partner');
const Review = require('../../models/Review');
const staticContent = require('./staticContent');

/**
 * Builds the chatbot's knowledge corpus from public site content.
 *
 * SECURITY — read before adding a source:
 *
 *   Contact and User are deliberately absent and must stay that way. Contact
 *   holds visitor names, emails, phone numbers and enquiry text; User holds
 *   account emails and password hashes. Anything indexed here can be surfaced
 *   to an anonymous visitor by asking the bot for it, so the corpus is
 *   restricted to content already published on the public site.
 *
 *   Rate card rows (PricingRule) are also excluded on purpose — the bot reaches
 *   prices only through the quote tool, which computes them in code. Indexing
 *   the rate card would let the model freehand its own estimates from it.
 *
 * Every builder below mirrors the filter its public controller uses, so the bot
 * can never mention something a visitor cannot already see on the site.
 */

const joinLines = (lines) => lines.filter(Boolean).join('\n');

const buildServices = async () => {
  // Mirrors serviceController.getServices — active only.
  const services = await Service.find({ isActive: true }).lean();
  const perService = services.map((s) => ({
    sourceType: 'service',
    sourceId: s._id,
    title: s.title,
    url: `/services/${s.slug}`,
    text: joinLines([
      `Service: ${s.title}`,
      s.shortDescription,
      s.description,
      s.features?.length ? `Includes: ${s.features.join(', ')}.` : '',
    ]),
  }));

  if (!services.length) return perService;

  // See the team roster note — same reasoning for "what services do you offer?"
  // and "how many services are there?".
  return [
    {
      sourceType: 'service',
      sourceId: null,
      sourceKey: 'services-list',
      title: 'All services',
      url: '/services',
      text: `Maurisys offers ${services.length} services: ${services
        .map((s) => s.title)
        .join(', ')}.`,
    },
    ...perService,
  ];
};

const buildProducts = async () => {
  // Mirrors productController.getProducts — active only.
  const products = await Product.find({ isActive: true }).lean();
  return products.map((p) => ({
    sourceType: 'product',
    sourceId: p._id,
    title: p.name,
    url: `/products/${p.slug}`,
    text: joinLines([
      `Product: ${p.name} (${p.category})`,
      p.shortDescription,
      p.description,
      p.features?.length ? `Features: ${p.features.join(', ')}.` : '',
      p.discountPrice
        ? `Price: रु ${p.discountPrice} (discounted from रु ${p.price}).`
        : `Price: रु ${p.price}.`,
      p.stock > 0 ? 'Currently in stock.' : 'Currently out of stock.',
    ]),
  }));
};

const buildPortfolio = async () => {
  const items = await Portfolio.find().sort({ completedAt: -1 }).lean();
  if (!items.length) return [];

  const perItem = items.map((p) => ({
    sourceType: 'portfolio',
    sourceId: p._id,
    title: p.title,
    url: `/portfolio`,
    text: joinLines([
      // "portfolio"/"case study" wording is here on purpose: without it a chunk
      // describing one project never matches a query about the collection
      // ("show me your portfolio"), and the projects stay invisible.
      `Portfolio project / case study: ${p.title} (${p.category})`,
      p.client ? `Client: ${p.client}.` : '',
      p.description,
      p.technologies?.length ? `Built with: ${p.technologies.join(', ')}.` : '',
      p.completedAt
        ? `Completed: ${new Date(p.completedAt).getFullYear()}.`
        : '',
    ]),
  }));

  // Aggregate — the chunk that actually answers "show me your portfolio" and
  // "what projects have you done?". Individual project chunks describe one
  // project each and score poorly against questions about the whole body of
  // work; see the team roster note for the same reasoning.
  const summary = {
    sourceType: 'portfolio',
    sourceId: null,
    sourceKey: 'portfolio-list',
    title: 'Our work',
    url: '/portfolio',
    text: joinLines([
      `Maurisys portfolio — recent projects and case studies. We have ${items.length} project${
        items.length === 1 ? '' : 's'
      } featured in our portfolio:`,
      items
        .map(
          (p) =>
            `- ${p.title} (${p.category})${p.client ? ` for ${p.client}` : ''}${
              p.technologies?.length ? `, built with ${p.technologies.join(', ')}` : ''
            }`
        )
        .join('\n'),
      'The full portfolio with images is at /portfolio.',
    ]),
  };

  return [summary, ...perItem];
};

const buildBlogs = async () => {
  // Mirrors blogController.getBlogs — published only. Drafts stay private.
  const blogs = await Blog.find({ isPublished: true }).lean();
  return blogs.map((b) => ({
    sourceType: 'blog',
    sourceId: b._id,
    title: b.title,
    url: `/blog/${b.slug}`,
    // The only long-form source — ingest.js splits this one.
    text: joinLines([
      `Blog post: ${b.title}`,
      b.excerpt,
      b.content,
      b.tags?.length ? `Tags: ${b.tags.join(', ')}.` : '',
    ]),
    splittable: true,
  }));
};

const buildTeam = async () => {
  // Public profile fields only — socials.email is a real address, so it is
  // excluded even though the record is otherwise public.
  const members = await Team.find({ isActive: true }).lean();
  if (!members.length) return [];

  const perMember = members.map((m) => ({
    sourceType: 'team',
    sourceId: m._id,
    title: m.name,
    url: '/about',
    text: joinLines([
      `Team member: ${m.name} — ${m.role} (${m.category}).`,
      m.bio,
    ]),
  }));

  // Aggregate roster. Without this, "how many people are on your team?"
  // retrieves individual bios that list everyone but never state a count, and
  // the model has to infer the number from fragments — which it often declines
  // to do. One chunk that answers the counting question directly fixes a whole
  // class of "how many / list all" questions.
  const roster = {
    sourceType: 'team',
    sourceId: null,
    sourceKey: 'team-roster',
    title: 'Our team',
    url: '/about',
    text: `The Maurisys team has ${members.length} members: ${members
      .map((m) => `${m.name} (${m.role})`)
      .join(', ')}.`,
  };

  return [roster, ...perMember];
};

const buildPartners = async () => {
  const partners = await Partner.find({ isActive: true }).lean();
  if (!partners.length) return [];
  // One chunk for the whole list — individually these are a name and a logo,
  // too thin to retrieve well on their own.
  return [
    {
      sourceType: 'partner',
      sourceId: null,
      sourceKey: 'partners-list',
      title: 'Partners',
      url: '/#partners',
      text: `Maurisys partners and collaborators: ${partners
        .map((p) => p.name)
        .join(', ')}.`,
    },
  ];
};

const buildReviews = async () => {
  // Mirrors reviewController.getReviews public path — approved only.
  // Reviewer email is deliberately dropped: it is collected for moderation,
  // never displayed on the site, and must not be retrievable from the bot.
  const reviews = await Review.find({ isApproved: true }).lean();
  if (!reviews.length) return [];
  return reviews.map((r) => ({
    sourceType: 'review',
    sourceId: r._id,
    title: `Review by ${r.name}`,
    url: '/reviews',
    text: joinLines([
      `Customer review — ${r.rating}/5 stars, from ${r.name}${
        r.role ? `, ${r.role}` : ''
      }:`,
      r.text,
    ]),
  }));
};

const buildStatic = async () =>
  staticContent.map((entry) => ({
    sourceType: 'static',
    sourceId: null,
    sourceKey: entry.key,
    title: entry.title,
    url: entry.url,
    text: entry.text,
  }));

/**
 * Returns every chunk candidate for the corpus. Chunks are not yet split or
 * embedded — ingest.js does that.
 */
const buildCorpus = async () => {
  const groups = await Promise.all([
    buildServices(),
    buildProducts(),
    buildPortfolio(),
    buildBlogs(),
    buildTeam(),
    buildPartners(),
    buildReviews(),
    buildStatic(),
  ]);
  return groups.flat();
};

module.exports = {
  buildCorpus,
  buildServices,
  buildProducts,
  buildPortfolio,
  buildBlogs,
  buildTeam,
  buildPartners,
  buildReviews,
  buildStatic,
};
