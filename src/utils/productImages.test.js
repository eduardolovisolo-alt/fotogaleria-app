const assert = require('assert');
const { parseImageKeys, stringifyImageKeys, MAX_PRODUCT_IMAGES } = require('./productImages');

assert.deepStrictEqual(parseImageKeys(null), []);
assert.deepStrictEqual(parseImageKeys('["a.jpg","b.jpg"]'), ['a.jpg', 'b.jpg']);
assert.deepStrictEqual(parseImageKeys('not-json'), ['not-json']);
assert.strictEqual(parseImageKeys(Array.from({ length: 20 }, (_, i) => `k${i}`)).length, MAX_PRODUCT_IMAGES);
assert.strictEqual(stringifyImageKeys(['x.png']), '["x.png"]');

console.log('productImages.test.js ok');
