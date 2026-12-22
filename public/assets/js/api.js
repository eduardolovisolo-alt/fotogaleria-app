const API_BASE_URL = window.location.origin;

const DEFAULT_WHATSAPP_NUMBER = window.STUDIO_WHATSAPP_NUMBER || '5491124043503';
let WHATSAPP_NUMBER = DEFAULT_WHATSAPP_NUMBER;
let whatsappNumberPromise = null;
const WHATSAPP_ADMIN_PAGES = ['/dashboard.html', '/admin.html', '/admin-gallery.html', '/admin-messages.html', '/admin-orders.html', '/admin-watermark.html', '/admin-control.html', '/admin-photographers.html', '/checkout.html', '/pedido.html'];

function toWhatsAppNumber(phone) {
  let digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('54')) return digits;
  if (digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length === 10) return `549${digits}`;
  if (digits.length >= 8 && digits.length <= 13) return `54${digits}`;
  return null;
}

function formatWhatsAppDisplay(phone) {
  const normalized = toWhatsAppNumber(phone);
  if (!normalized) return '';
  if (normalized.startsWith('549') && normalized.length === 13) {
    const local = normalized.slice(3);
    return `${local.slice(0, 2)} ${local.slice(2, 6)} ${local.slice(6)}`;
  }
  if (normalized.startsWith('54')) return `+${normalized}`;
  return normalized;
}

function canManagePanel(user) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return user.role === 'photographer' && user.photographer_status === 'approved';
}

function panelPath(user) {
  return canManagePanel(user) ? 'admin.html' : 'dashboard.html';
}

function applyStaffNav(user) {
  const photoNav = document.getElementById('photographers-nav');
  const messagesNav = document.getElementById('messages-nav');
  if (user && user.role === 'admin') {
    if (photoNav) photoNav.style.display = '';
  } else if (messagesNav) {
    messagesNav.style.display = 'none';
  }
}

async function loadWhatsAppNumber() {
  if (!whatsappNumberPromise) {
    const params = new URLSearchParams(window.location.search);
    const query = new URLSearchParams();
    if (params.get('slug')) query.set('slug', params.get('slug'));
    if (params.get('u')) query.set('photographer', params.get('u'));
    const suffix = query.toString() ? `?${query.toString()}` : '';
    whatsappNumberPromise = fetch(`${API_BASE_URL}/api/contact/whatsapp${suffix}`)
      .then(async (res) => {
        if (!res.ok) return {};
        return res.json().catch(() => ({}));
      })
      .then((data) => {
        const next = toWhatsAppNumber(data.number);
        if (next) WHATSAPP_NUMBER = next;
        return WHATSAPP_NUMBER;
      })
      .catch(() => WHATSAPP_NUMBER);
  }
  return whatsappNumberPromise;
}

function setStudioWhatsAppNumber(phone) {
  const next = toWhatsAppNumber(phone);
  if (next) {
    WHATSAPP_NUMBER = next;
    whatsappNumberPromise = Promise.resolve(next);
  }
  return WHATSAPP_NUMBER;
}

function whatsappHref(text, number = WHATSAPP_NUMBER) {
  const target = number || WHATSAPP_NUMBER;
  return `https://wa.me/${target}?text=${encodeURIComponent(text)}`;
}

function openWhatsApp(url, linkEl) {
  if (linkEl) linkEl.href = url;
  if (!url || url === '#') return false;
  const popup = window.open(url, '_blank');
  if (!popup && !linkEl) window.location.href = url;
  return Boolean(popup);
}

function formatMoneyAR(amount) {
  return Number(amount || 0).toLocaleString('es-AR');
}

function buildClientOrderWhatsAppUrl({ order, galleryName, photoNames, clientName, clientEmail, clientPhone, downloadUrl }) {
  const names = photoNames || [];
  const photoLines = names.length
    ? names.map((name) => `• ${name}`).join('\n')
    : `• ${order.photo_count} foto(s)`;
  const productLines = (order.products || []).filter((item) => Number(item.quantity) > 0);
  const productText = productLines.length
    ? `\nProductos extra:\n${productLines.map((item) => `• ${item.quantity} × ${item.name}`).join('\n')}`
    : '';
  const total = Number(order.total_amount) > 0 ? `\nTotal: $${formatMoneyAR(order.total_amount)}` : '';
  const text = [
    'Hola! Quiero confirmar este pedido:',
    '',
    `Pedido #${order.id}`,
    order.access_pin ? `PIN: ${order.access_pin}` : null,
    `Galería: ${galleryName}`,
    `Fotos (${order.photo_count}):`,
    photoLines,
    productText,
    total,
    '',
    `Nombre: ${clientName}`,
    `Email: ${clientEmail}`,
    clientPhone ? `WhatsApp: ${clientPhone}` : null,
    downloadUrl ? `\nSeguí tu pedido y descargá cuando esté listo:\n${downloadUrl}` : null,
    `\nSi no tenés el link, entrá a Mi pedido con el #${order.id} y el PIN:\n${orderPinPageUrl()}`,
  ].filter(Boolean).join('\n');

  return whatsappHref(text, WHATSAPP_NUMBER || DEFAULT_WHATSAPP_NUMBER);
}

function orderAccessUrl(order) {
  if (!order || !order.download_token) return '';
  return `${window.location.origin}/pedido.html?c=${encodeURIComponent(order.download_token)}`;
}

function orderPinPageUrl() {
  return `${window.location.origin}/pedido.html`;
}

function buildPhotographerReplyWhatsAppUrl(order, galleryName, extras = {}) {
  const number = toWhatsAppNumber(order.client_phone);
  if (!number) return null;
  const downloadUrl = extras.downloadUrl || orderAccessUrl(order);
  const pinPage = extras.pinPageUrl || orderPinPageUrl();
  const ready = downloadUrl && (order.status === 'paid' || order.status === 'shipped');
  const text = ready
    ? [
      `Hola ${order.client_name}! Tu pedido #${order.id} de ${galleryName} ya está listo para descargar.`,
      '',
      `Link directo: ${downloadUrl}`,
      order.access_pin ? `PIN: ${order.access_pin}` : null,
      '',
      `Si el link no abre, entrá a Mi pedido, poné el número #${order.id} y el PIN:`,
      pinPage,
    ].filter(Boolean).join('\n')
    : `Hola ${order.client_name}! Te escribo por tu pedido #${order.id} de ${galleryName} (${order.photo_count} foto${order.photo_count === 1 ? '' : 's'}).`;
  return whatsappHref(text, number);
}

window.canManagePanel = canManagePanel;
window.panelPath = panelPath;
window.applyStaffNav = applyStaffNav;
window.DEFAULT_WHATSAPP_NUMBER = DEFAULT_WHATSAPP_NUMBER;
window.toWhatsAppNumber = toWhatsAppNumber;
window.formatWhatsAppDisplay = formatWhatsAppDisplay;
window.loadWhatsAppNumber = loadWhatsAppNumber;
window.setStudioWhatsAppNumber = setStudioWhatsAppNumber;
window.whatsappHref = whatsappHref;
window.openWhatsApp = openWhatsApp;
window.buildClientOrderWhatsAppUrl = buildClientOrderWhatsAppUrl;
window.buildPhotographerReplyWhatsAppUrl = buildPhotographerReplyWhatsAppUrl;
window.orderAccessUrl = orderAccessUrl;
window.orderPinPageUrl = orderPinPageUrl;

function injectWhatsAppButton() {
  if (WHATSAPP_ADMIN_PAGES.includes(window.location.pathname)) return;

  const link = document.createElement('a');
  link.className = 'whatsapp-float';
  link.href = whatsappHref('Hola! Vengo de Punto Directo Media.');
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.setAttribute('aria-label', 'Escribinos por WhatsApp');
  link.innerHTML = `
    <svg viewBox="0 0 32 32" width="28" height="28" fill="currentColor">
      <path d="M16.001 3C9.373 3 4 8.373 4 15c0 2.29.633 4.435 1.735 6.267L4 29l7.938-1.7A11.94 11.94 0 0 0 16.001 27C22.628 27 28 21.627 28 15S22.628 3 16.001 3zm0 21.818c-1.94 0-3.79-.508-5.41-1.47l-.388-.23-4.71 1.008 1.028-4.59-.253-.4A9.77 9.77 0 0 1 6.18 15c0-5.415 4.406-9.818 9.82-9.818 5.414 0 9.818 4.403 9.818 9.818 0 5.415-4.404 9.818-9.818 9.818zm5.393-7.35c-.295-.148-1.746-.862-2.017-.96-.27-.099-.468-.148-.665.148-.197.296-.762.96-.934 1.157-.172.198-.344.222-.64.074-.295-.148-1.245-.459-2.372-1.463-.877-.782-1.47-1.748-1.642-2.044-.172-.296-.018-.456.13-.603.133-.133.296-.345.443-.518.148-.172.197-.296.296-.494.099-.198.05-.37-.025-.518-.074-.148-.665-1.604-.911-2.197-.24-.577-.485-.499-.665-.508-.172-.008-.37-.01-.567-.01-.198 0-.518.074-.79.37-.271.296-1.036 1.013-1.036 2.47 0 1.456 1.06 2.863 1.208 3.06.148.198 2.086 3.186 5.053 4.468.706.305 1.257.487 1.687.623.709.226 1.354.194 1.864.118.569-.085 1.746-.714 1.992-1.403.246-.69.246-1.28.172-1.403-.074-.123-.271-.198-.567-.346z"/>
    </svg>
  `;
  document.body.appendChild(link);
  if (typeof patchStudioWhatsAppLinks === 'function') patchStudioWhatsAppLinks();
}

document.addEventListener('DOMContentLoaded', async () => {
  await loadWhatsAppNumber();
  injectWhatsAppButton();
});

// Protección liviana contra descarga casual de fotos: bloquea clic derecho,
// mantener presionado (long-press) y arrastrar sobre imágenes marcadas como
// "protected-photo". No es infalible (dev tools, captura de pantalla siguen
// funcionando), pero frena al usuario casual. La protección real es la
// marca de agua que ya llevan estas imágenes.
document.addEventListener('contextmenu', (e) => {
  if (e.target.closest && e.target.closest('.protected-photo, .img-shield')) {
    e.preventDefault();
  }
});

document.addEventListener('dragstart', (e) => {
  if (e.target.closest && e.target.closest('.protected-photo, .img-shield')) {
    e.preventDefault();
  }
});

async function apiRequest(path, { method = 'GET', body, token, isFormData = false, extraHeaders = {} } = {}) {
  const headers = { ...extraHeaders };
  if (!isFormData) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: isFormData ? body : (body ? JSON.stringify(body) : undefined),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const fallback = res.status === 413
      ? 'La foto es demasiado pesada para el servidor.'
      : 'Ocurrió un error inesperado.';
    const error = new Error(data.error || fallback);
    error.locked = !!data.locked;
    error.status = res.status;
    throw error;
  }
  return data;
}

function saveSession({ user, token }) {
  localStorage.setItem('fg_token', token);
  localStorage.setItem('fg_user', JSON.stringify(user));
}

function getSession() {
  const token = localStorage.getItem('fg_token');
  const user = JSON.parse(localStorage.getItem('fg_user') || 'null');
  return token && user ? { token, user } : null;
}

function clearSession() {
  localStorage.removeItem('fg_token');
  localStorage.removeItem('fg_user');
}

function parseDiscountTiers(raw) {
  const list = Array.isArray(raw) ? raw : [];
  return list
    .map((tier) => ({
      min: Math.max(2, parseInt(tier.min, 10) || 0),
      percent: Math.max(0, Math.min(80, Number(tier.percent) || 0)),
    }))
    .filter((tier) => tier.min >= 2 && tier.percent > 0);
}

function quotePhotoOrder(pricePerPhoto, count, tiers) {
  const unit = Number(pricePerPhoto) || 0;
  const qty = Number(count) || 0;
  const subtotal = Math.round(unit * qty * 100) / 100;
  let percent = 0;
  parseDiscountTiers(tiers).forEach((tier) => {
    if (qty >= tier.min && tier.percent > percent) percent = tier.percent;
  });
  const discount = Math.round(subtotal * (percent / 100) * 100) / 100;
  const total = Math.max(0, Math.round((subtotal - discount) * 100) / 100);
  return { unit, qty, subtotal, percent, discount, total };
}

function roundMoney(n) {
  return Math.max(0, Math.round((Number(n) || 0) * 100) / 100);
}

function galleryPricingFrom(gallery) {
  const g = gallery || {};
  return {
    saleMode: String(g.saleMode || g.sale_mode || '').toLowerCase() === 'package' ? 'package' : 'individual',
    pricePerPhoto: Number(g.pricePerPhoto ?? g.price_per_photo) || 0,
    discountTiers: g.discountTiers || g.discount_tiers || [],
    selectionLimit: parseInt(g.selectionLimit ?? g.selection_limit, 10) || 0,
    extraPhotoPrice: Number(g.extraPhotoPrice ?? g.extra_photo_price) || 0,
    packagePrice: Number(g.packagePrice ?? g.package_price) || 0,
  };
}

function packageHardCap(gallery) {
  const pricing = galleryPricingFrom(gallery);
  if (pricing.saleMode !== 'package' || !pricing.selectionLimit) return null;
  if (pricing.extraPhotoPrice > 0) return null;
  return pricing.selectionLimit;
}

function quoteGalleryOrder(gallery, photoCount, productLines) {
  const pricing = galleryPricingFrom(gallery);
  const qty = Math.max(0, parseInt(photoCount, 10) || 0);
  let photos;
  if (pricing.saleMode === 'package') {
    const included = pricing.selectionLimit || 0;
    const extras = Math.max(0, qty - included);
    const extrasTotal = roundMoney(extras * pricing.extraPhotoPrice);
    const subtotal = roundMoney(pricing.packagePrice + extrasTotal);
    photos = {
      mode: 'package',
      qty,
      included,
      extras,
      extraPrice: pricing.extraPhotoPrice,
      packagePrice: pricing.packagePrice,
      extrasTotal,
      unit: pricing.extraPhotoPrice,
      subtotal,
      percent: 0,
      discount: 0,
      total: subtotal,
    };
  } else {
    photos = {
      mode: 'individual',
      included: qty,
      extras: 0,
      extraPrice: 0,
      packagePrice: 0,
      extrasTotal: 0,
      ...quotePhotoOrder(pricing.pricePerPhoto, qty, pricing.discountTiers),
    };
  }
  const products = (Array.isArray(productLines) ? productLines : [])
    .map((line) => {
      const quantity = Math.max(0, parseInt(line.quantity, 10) || 0);
      const unitPrice = roundMoney(line.unitPrice ?? line.unit_price ?? line.price);
      return {
        productId: line.productId || line.product_id || null,
        name: String(line.name || '').trim(),
        quantity,
        unitPrice,
        total: roundMoney(unitPrice * quantity),
      };
    })
    .filter((line) => line.quantity > 0 && line.name);
  const productsTotal = roundMoney(products.reduce((sum, line) => sum + line.total, 0));
  return { ...photos, products, productsTotal, grandTotal: roundMoney(photos.total + productsTotal) };
}

function isFreeDownloadEnabled(gallery) {
  if (!gallery) return false;
  const value = gallery.allowFreeDownload ?? gallery.allow_free_download;
  return value === true || value === 1 || value === '1';
}

function formatSaleHint(gallery) {
  const pricing = galleryPricingFrom(gallery);
  let hint = '';
  if (pricing.saleMode === 'package') {
    const included = pricing.selectionLimit
      ? `Paquete de ${pricing.selectionLimit} foto${pricing.selectionLimit === 1 ? '' : 's'}`
      : 'Paquete de fotos';
    const pack = pricing.packagePrice ? ` por $${formatMoneyAR(pricing.packagePrice)}` : '';
    const extras = pricing.extraPhotoPrice
      ? ` · extras $${formatMoneyAR(pricing.extraPhotoPrice)}`
      : ' · sin extras';
    hint = `${included}${pack}${extras}`;
  } else if (pricing.pricePerPhoto) {
    const tiers = parseDiscountTiers(pricing.discountTiers);
    const disc = tiers.length
      ? ` · ${tiers.map((t) => `${t.percent}% desde ${t.min}`).join(', ')}`
      : '';
    hint = `$${formatMoneyAR(pricing.pricePerPhoto)} / foto${disc}`;
  }
  if (isFreeDownloadEnabled(gallery)) {
    return hint ? `Descarga libre · ${hint}` : 'Descarga libre';
  }
  return hint;
}

function packageQuotaFrom(gallery, selectedCount) {
  const pricing = galleryPricingFrom(gallery);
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
  const quota = packageQuotaFrom(gallery, nextCount);
  if (!quota) return false;
  const prev = Math.max(0, parseInt(previousCount, 10) || 0);
  return prev < quota.included && nextCount >= quota.included;
}

window.parseDiscountTiers = parseDiscountTiers;
window.quotePhotoOrder = quotePhotoOrder;
window.quoteGalleryOrder = quoteGalleryOrder;
window.packageHardCap = packageHardCap;
window.galleryPricingFrom = galleryPricingFrom;
window.packageQuotaFrom = packageQuotaFrom;
window.crossedPackageIncluded = crossedPackageIncluded;
window.formatSaleHint = formatSaleHint;
window.isFreeDownloadEnabled = isFreeDownloadEnabled;
window.formatMoneyAR = formatMoneyAR;

function getClientToken() {
  let token = localStorage.getItem('fg_client_token');
  if (!token) {
    token = crypto.randomUUID();
    localStorage.setItem('fg_client_token', token);
  }
  return token;
}
