const assert = require('assert');
const {
  normalizeSaleMode,
  packageHardCap,
  quotePhotoOrder,
  quoteGalleryOrder,
} = require('./pricing');

assert.strictEqual(normalizeSaleMode('package'), 'package');
assert.strictEqual(normalizeSaleMode('PACKAGE'), 'package');
assert.strictEqual(normalizeSaleMode('individual'), 'individual');
assert.strictEqual(normalizeSaleMode(''), 'individual');

const individual = quotePhotoOrder(3000, 10, [{ min: 5, percent: 10 }, { min: 10, percent: 20 }]);
assert.strictEqual(individual.subtotal, 30000);
assert.strictEqual(individual.percent, 20);
assert.strictEqual(individual.discount, 6000);
assert.strictEqual(individual.total, 24000);

const fiesta = quoteGalleryOrder(
  {
    saleMode: 'individual',
    pricePerPhoto: 3000,
    discountTiers: [{ min: 5, percent: 10 }],
  },
  5
);
assert.strictEqual(fiesta.mode, 'individual');
assert.strictEqual(fiesta.percent, 10);
assert.strictEqual(fiesta.grandTotal, 13500);

const wedding = quoteGalleryOrder(
  {
    sale_mode: 'package',
    selection_limit: 50,
    package_price: 150000,
    extra_photo_price: 2500,
  },
  62
);
assert.strictEqual(wedding.mode, 'package');
assert.strictEqual(wedding.included, 50);
assert.strictEqual(wedding.extras, 12);
assert.strictEqual(wedding.extrasTotal, 30000);
assert.strictEqual(wedding.total, 180000);
assert.strictEqual(wedding.grandTotal, 180000);

const withProducts = quoteGalleryOrder(
  { saleMode: 'package', selectionLimit: 20, extraPhotoPrice: 1000, packagePrice: 0 },
  22,
  [{ name: 'Fotolibro 20x30', quantity: 1, unitPrice: 85000 }, { name: 'Copia 15x21', quantity: 2, price: 4000 }]
);
assert.strictEqual(withProducts.extras, 2);
assert.strictEqual(withProducts.productsTotal, 93000);
assert.strictEqual(withProducts.grandTotal, 95000);

assert.strictEqual(packageHardCap({ saleMode: 'package', selectionLimit: 40 }), 40);
assert.strictEqual(packageHardCap({ saleMode: 'package', selectionLimit: 40, extraPhotoPrice: 2500 }), null);
assert.strictEqual(packageHardCap({ saleMode: 'individual', selectionLimit: 40 }), null);

console.log('pricing tests ok');
