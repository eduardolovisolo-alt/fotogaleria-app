const assert = require('assert');
const {
  isFreeDownloadEnabled,
  galleryPhotoFilePath,
} = require('./galleryDownload');

assert.strictEqual(isFreeDownloadEnabled(null), false);
assert.strictEqual(isFreeDownloadEnabled({}), false);
assert.strictEqual(isFreeDownloadEnabled({ allow_free_download: 0 }), false);
assert.strictEqual(isFreeDownloadEnabled({ allowFreeDownload: false }), false);
assert.strictEqual(isFreeDownloadEnabled({ allow_free_download: 1 }), true);
assert.strictEqual(isFreeDownloadEnabled({ allowFreeDownload: true }), true);
assert.strictEqual(isFreeDownloadEnabled({ allow_free_download: '1' }), true);

assert.strictEqual(
  galleryPhotoFilePath('boda-sofia', 42),
  '/api/galleries/boda-sofia/photos/42/file'
);
assert.strictEqual(
  galleryPhotoFilePath('boda sofia', 42, 'tok en'),
  '/api/galleries/boda%20sofia/photos/42/file?access=tok%20en'
);

console.log('galleryDownload tests passed');
