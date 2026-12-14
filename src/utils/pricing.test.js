const assert = require('assert');
const {
  normalizeSaleMode,
  packageHardCap,
  packageQuota,
  crossedPackageIncluded,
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

const quota = packageQuota({ saleMode: 'package', selectionLimit: 50, extraPhotoPrice: 5000 }, 50);
assert.strictEqual(quota.included, 50);
assert.strictEqual(quota.used, 50);
assert.strictEqual(quota.extras, 0);
assert.strictEqual(quota.reached, true);
assert.strictEqual(quota.allowsExtras, true);
assert.strictEqual(crossedPackageIncluded(49, 50, { saleMode: 'package', selectionLimit: 50 }), true);
assert.strictEqual(crossedPackageIncluded(50, 51, { saleMode: 'package', selectionLimit: 50 }), false);
assert.strictEqual(crossedPackageIncluded(0, 50, { saleMode: 'package', selectionLimit: 50 }), true);
assert.strictEqual(crossedPackageIncluded(10, 20, { saleMode: 'individual', selectionLimit: 50 }), false);

console.log('pricing tests ok');
