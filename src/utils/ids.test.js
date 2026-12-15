const assert = require('assert');
const { sameId, normalizePositiveIds } = require('./ids');

assert.strictEqual(sameId(1, '1'), true);
assert.strictEqual(sameId(1, 2), false);
assert.strictEqual(sameId(undefined, 1), false);

assert.deepStrictEqual(normalizePositiveIds([1, '2', 2, 0, -3, 'x', 4.5, null]), [1, 2]);
assert.deepStrictEqual(normalizePositiveIds(undefined), []);
assert.deepStrictEqual(normalizePositiveIds('1'), []);

const owned = new Set([10, 20]);
const assigned = normalizePositiveIds([10, 99, '20', 0]).filter((id) => owned.has(id));
assert.deepStrictEqual(assigned, [10, 20]);

console.log('ids tests passed');
