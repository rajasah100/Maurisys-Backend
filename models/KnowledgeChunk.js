const mongoose = require('mongoose');

// One embedded chunk of public site content. The `embedding` array is what the
// Atlas Vector Search index is built on — its length must match the embedding
// model's output dimension exactly, and changing models means dropping the
// index and re-embedding everything.
const knowledgeChunkSchema = new mongoose.Schema(
  {
    text: {
      type: String,
      required: true,
    },
    embedding: {
      type: [Number],
      required: true,
      select: false, // never ship vectors to API consumers
    },
    sourceType: {
      type: String,
      required: true,
      enum: [
        'service',
        'product',
        'portfolio',
        'blog',
        'team',
        'partner',
        'review',
        'static',
      ],
    },
    // Null for static content that has no database row.
    sourceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    // Stable key for static chunks (e.g. 'faq-pricing') so re-indexing replaces
    // rather than duplicates them.
    sourceKey: {
      type: String,
      default: null,
    },
    title: {
      type: String,
      default: '',
    },
    // Public page this chunk came from, used to cite sources in answers.
    url: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

// Re-indexing a single record deletes and reinserts by source.
knowledgeChunkSchema.index({ sourceType: 1, sourceId: 1 });
knowledgeChunkSchema.index({ sourceKey: 1 });

module.exports = mongoose.model('KnowledgeChunk', knowledgeChunkSchema);
