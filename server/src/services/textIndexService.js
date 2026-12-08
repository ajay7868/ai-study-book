const logger = require('../config/logger');

const textIndexModels = () => [require('../models/Book'), require('../models/BookPageText')];

const MONGO_TEXT_DEFAULTS = { default_language: 'english', language_override: 'language' };

const schemaTextIndex = (Model) => {
  const entry = Model.schema.indexes().find(([fields]) => Object.values(fields).includes('text'));
  return entry ? { fields: entry[0], options: entry[1] || {} } : null;
};

const sameTextIndex = (current, wanted) => {
  const want = { ...MONGO_TEXT_DEFAULTS, ...wanted.options };
  const currentFields = Object.keys(current.weights || {}).sort().join(',');
  const wantedFields = Object.keys(wanted.fields).sort().join(',');
  return currentFields === wantedFields
    && (current.default_language || MONGO_TEXT_DEFAULTS.default_language) === want.default_language
    && (current.language_override || MONGO_TEXT_DEFAULTS.language_override) === want.language_override;
};

/**
 * MongoDB allows one text index per collection and won't change its options in place,
 * so an index built before the language_override fix makes Mongoose's autoIndex fail
 * and leaves the old (insert-breaking) options active. Drop and rebuild it when the
 * options differ. While it rebuilds, $text queries fail: in-book search falls back to
 * regex; the catalogue search returns an error for those seconds.
 */
async function ensureTextIndex(Model, { apply = true } = {}) {
  const wanted = schemaTextIndex(Model);
  if (!wanted) return 'none';

  // Let Mongoose's own index build finish (or fail on the conflict) before we look.
  await Model.init().catch(() => {});

  let indexes = [];
  try {
    indexes = await Model.collection.indexes();
  } catch (error) {
    if (error?.codeName !== 'NamespaceNotFound' && error?.code !== 26) throw error;
  }
  const current = indexes.find((ix) => ix.key && ix.key._fts === 'text');
  if (current && sameTextIndex(current, wanted)) return 'ok';
  if (!apply) return current ? 'needs-rebuild' : 'missing';

  if (current) await Model.collection.dropIndex(current.name);
  await Model.collection.createIndex(wanted.fields, wanted.options);
  return current ? 'rebuilt' : 'created';
}

async function ensureTextIndexes({ apply = true } = {}) {
  const results = {};
  for (const Model of textIndexModels()) {
    results[Model.modelName] = await ensureTextIndex(Model, { apply });
    if (['rebuilt', 'created'].includes(results[Model.modelName])) {
      logger.info('text index updated', { model: Model.modelName, result: results[Model.modelName] });
    }
  }
  return results;
}

module.exports = { ensureTextIndex, ensureTextIndexes };
