const HTML_ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#x27;',
};

const LEGACY_UNESCAPES = Object.fromEntries(
  Object.entries(HTML_ESCAPES).map(([char, entity]) => [entity, char])
);

/** Escape a value for an HTML text node or a quoted attribute. */
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);

/**
 * Reverse exactly one pass of the old request-body escaping (same five entities,
 * single pass so "&amp;lt;" becomes "&lt;", not "<").
 */
const unescapeLegacyHtml = (value) => {
  if (typeof value !== 'string') return value;
  return value.replace(/&(?:amp|lt|gt|quot|#x27);/g, (entity) => LEGACY_UNESCAPES[entity]);
};

module.exports = { escapeHtml, unescapeLegacyHtml };
