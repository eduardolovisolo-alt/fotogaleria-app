function sameId(a, b) {
  const left = Number(a);
  const right = Number(b);
  return Number.isFinite(left) && left === right;
}

function normalizePositiveIds(ids) {
  return [...new Set((Array.isArray(ids) ? ids : [])
    .map((id) => Number(id))
    .filter((id) => Number.isInteger(id) && id > 0))];
}

module.exports = { sameId, normalizePositiveIds };
