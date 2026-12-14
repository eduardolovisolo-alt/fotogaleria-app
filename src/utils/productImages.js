const MAX_PRODUCT_IMAGES = 8;

function parseImageKeys(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.filter((key) => typeof key === 'string' && key.trim()).slice(0, MAX_PRODUCT_IMAGES);
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((key) => typeof key === 'string' && key.trim()).slice(0, MAX_PRODUCT_IMAGES);
  } catch {
    return typeof raw === 'string' && raw.trim() ? [raw.trim()] : [];
  }
}

function stringifyImageKeys(keys) {
  return JSON.stringify(parseImageKeys(keys));
}

module.exports = {
  MAX_PRODUCT_IMAGES,
  parseImageKeys,
  stringifyImageKeys,
};
