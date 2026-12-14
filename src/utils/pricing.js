function roundMoney(n) {
  return Math.max(0, Math.round((Number(n) || 0) * 100) / 100);
}

function normalizeSaleMode(value) {
  return String(value || '').toLowerCase() === 'package' ? 'package' : 'individual';
}

function toPositiveIntOrNull(value) {
  if (value === undefined || value === null || value === '') return null;
  const n = parseInt(value, 10);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

function toMoneyOrNull(value) {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return roundMoney(n);
}

function normalizeDiscountTiers(input) {
  const list = Array.isArray(input) ? input : [];
  return list
    .map((tier) => ({
      min: Math.max(2, parseInt(tier.min, 10) || 0),
      percent: Math.max(0, Math.min(80, Number(tier.percent) || 0)),
    }))
    .filter((tier) => tier.min >= 2 && tier.percent > 0)
    .sort((a, b) => a.min - b.min)
    .slice(0, 3);
}

function parseDiscountTiers(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return normalizeDiscountTiers(raw);
  try {
    return normalizeDiscountTiers(JSON.parse(raw));
  } catch {
    return [];
  }
}

function firstDefined(row, camel, snake) {
  if (!row) return undefined;
  if (row[camel] !== undefined && row[camel] !== null) return row[camel];
  if (row[snake] !== undefined && row[snake] !== null) return row[snake];
  return row[camel] ?? row[snake];
}

function galleryPricingFromRow(gallery) {
  if (!gallery) {
    return {
      saleMode: 'individual',
      pricePerPhoto: null,
      discountTiers: [],
      selectionLimit: null,
      extraPhotoPrice: null,
      packagePrice: null,
    };
  }
  return {
    saleMode: normalizeSaleMode(firstDefined(gallery, 'saleMode', 'sale_mode')),
    pricePerPhoto: toMoneyOrNull(firstDefined(gallery, 'pricePerPhoto', 'price_per_photo')),
    discountTiers: parseDiscountTiers(gallery.discountTiers || gallery.discount_tiers),
    selectionLimit: toPositiveIntOrNull(firstDefined(gallery, 'selectionLimit', 'selection_limit')),
    extraPhotoPrice: toMoneyOrNull(firstDefined(gallery, 'extraPhotoPrice', 'extra_photo_price')),
    packagePrice: toMoneyOrNull(firstDefined(gallery, 'packagePrice', 'package_price')),
  };
}

function packageHardCap(gallery) {
  const pricing = galleryPricingFromRow(gallery);
  if (pricing.saleMode !== 'package' || !pricing.selectionLimit) return null;
  if (Number(pricing.extraPhotoPrice) > 0) return null;
  return pricing.selectionLimit;
}

function packageQuota(gallery, selectedCount = 0) {
  const pricing = galleryPricingFromRow(gallery);
  if (pricing.saleMode !== 'package' || !pricing.selectionLimit) return null;
  const included = pricing.selectionLimit;
  const count = Math.max(0, parseInt(selectedCount, 10) || 0);
  const used = Math.min(count, included);
  const extras = Math.max(0, count - included);
  const extraPrice = Number(pricing.extraPhotoPrice) || 0;
  return {
    included,
    used,
    extras,
    extraPrice,
    allowsExtras: extraPrice > 0,
    remaining: Math.max(0, included - count),
    percent: Math.min(100, Math.round((used / included) * 100)),
    reached: count >= included,
  };
}

function crossedPackageIncluded(previousCount, nextCount, gallery) {
  const quota = packageQuota(gallery, nextCount);
  if (!quota) return false;
  const prev = Math.max(0, parseInt(previousCount, 10) || 0);
  return prev < quota.included && nextCount >= quota.included;
}

function quotePhotoOrder(pricePerPhoto, count, tiers) {
  const unit = Number(pricePerPhoto) || 0;
  const qty = Number(count) || 0;
  const subtotal = roundMoney(unit * qty);
  let percent = 0;
  parseDiscountTiers(tiers).forEach((tier) => {
    if (qty >= tier.min && tier.percent > percent) percent = tier.percent;
  });
  const discount = roundMoney(subtotal * (percent / 100));
  const total = roundMoney(subtotal - discount);
  return { unit, qty, subtotal, percent, discount, total };
}

function normalizeProductLines(lines) {
  const list = Array.isArray(lines) ? lines : [];
  return list
    .map((line) => {
      const quantity = Math.max(0, parseInt(line.quantity, 10) || 0);
      const unitPrice = roundMoney(line.unitPrice ?? line.unit_price ?? line.price);
      const name = String(line.name || '').trim().slice(0, 150);
      const productId = parseInt(line.productId ?? line.product_id, 10) || null;
      return {
        productId,
        name,
        quantity,
        unitPrice,
        total: roundMoney(unitPrice * quantity),
      };
    })
    .filter((line) => line.quantity > 0 && line.name);
}

function quoteGalleryOrder(gallery, photoCount, productLines) {
  const pricing = galleryPricingFromRow(gallery);
  const qty = Math.max(0, parseInt(photoCount, 10) || 0);
  let photos;

  if (pricing.saleMode === 'package') {
    const included = pricing.selectionLimit || 0;
    const extras = Math.max(0, qty - included);
    const extraPrice = Number(pricing.extraPhotoPrice) || 0;
    const packagePrice = Number(pricing.packagePrice) || 0;
    const extrasTotal = roundMoney(extras * extraPrice);
    const subtotal = roundMoney(packagePrice + extrasTotal);
    photos = {
      mode: 'package',
      qty,
      included,
      extras,
      extraPrice,
      packagePrice,
      extrasTotal,
      unit: extraPrice,
      subtotal,
      percent: 0,
      discount: 0,
      total: subtotal,
    };
  } else {
    const quoted = quotePhotoOrder(pricing.pricePerPhoto, qty, pricing.discountTiers);
    photos = {
      mode: 'individual',
      included: qty,
      extras: 0,
      extraPrice: 0,
      packagePrice: 0,
      extrasTotal: 0,
      ...quoted,
    };
  }

  const products = normalizeProductLines(productLines);
  const productsTotal = roundMoney(products.reduce((sum, line) => sum + line.total, 0));
  const grandTotal = roundMoney(photos.total + productsTotal);
  return { ...photos, products, productsTotal, grandTotal };
}

module.exports = {
  roundMoney,
  normalizeSaleMode,
  toPositiveIntOrNull,
  toMoneyOrNull,
  normalizeDiscountTiers,
  parseDiscountTiers,
  galleryPricingFromRow,
  packageHardCap,
  packageQuota,
  crossedPackageIncluded,
  quotePhotoOrder,
  normalizeProductLines,
  quoteGalleryOrder,
};
