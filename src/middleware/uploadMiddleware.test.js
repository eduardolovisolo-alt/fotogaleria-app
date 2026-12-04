const assert = require('assert');
const upload = require('./uploadMiddleware');

const { isAllowedImage } = upload;

assert.strictEqual(isAllowedImage({ mimetype: 'image/png', originalname: 'logo.png' }), true);
assert.strictEqual(isAllowedImage({ mimetype: 'image/jpeg', originalname: 'logo.jpg' }), true);
assert.strictEqual(isAllowedImage({ mimetype: 'image/webp', originalname: 'logo.webp' }), true);
assert.strictEqual(isAllowedImage({ mimetype: 'image/x-png', originalname: 'logo.png' }), true);
assert.strictEqual(isAllowedImage({ mimetype: 'application/octet-stream', originalname: 'Logotipo LR.png' }), true);
assert.strictEqual(isAllowedImage({ mimetype: '', originalname: 'sello.JPG' }), true);
assert.strictEqual(isAllowedImage({ mimetype: 'application/pdf', originalname: 'doc.pdf' }), false);
assert.strictEqual(isAllowedImage({ mimetype: 'image/svg+xml', originalname: 'logo.svg' }), false);

console.log('uploadMiddleware.test.js ok');
