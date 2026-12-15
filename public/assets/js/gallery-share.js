function galleryClientUrl(slug) {
  return `${window.location.origin}/gallery.html?slug=${encodeURIComponent(slug || '')}`;
}

function galleryShareMessage(name, url) {
  const label = String(name || '').trim();
  return label
    ? `Te comparto la galería "${label}":\n${url}`
    : `Te comparto esta galería de fotos:\n${url}`;
}

function escapeShareAttr(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;');
}

function makeGalleryQr(url) {
  if (typeof qrcode !== 'function') return null;
  if (qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs['UTF-8']) {
    qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
  }
  const qr = qrcode(0, 'M');
  qr.addData(url, 'Byte');
  qr.make();
  return {
    svg: qr.createSvgTag({
      cellSize: 4,
      margin: 2,
      scalable: true,
      alt: 'Código QR de la galería',
      title: 'Código QR de la galería',
    }),
    dataUrl: qr.createDataURL(8, 16),
  };
}

function galleryShareMarkup({ name, slug }) {
  const url = galleryClientUrl(slug);
  return `
    <div class="gallery-share" data-gallery-share data-slug="${escapeShareAttr(slug)}" data-name="${escapeShareAttr(name)}">
      <p class="gallery-share-title">Compartir esta galería</p>
      <div class="share-box gallery-share-link">
        <input type="text" readonly value="${escapeShareAttr(url)}" aria-label="Vínculo de la galería" />
        <button type="button" class="secondary" data-share-copy>Copiar</button>
      </div>
      <div class="gallery-share-row">
        <div class="gallery-share-qr" data-share-qr></div>
        <div class="gallery-share-actions">
          <a class="secondary" data-share-open href="${escapeShareAttr(url)}" target="_blank" rel="noopener noreferrer">Abrir galería</a>
          <a class="secondary" data-share-wa target="_blank" rel="noopener noreferrer">WhatsApp</a>
          <button type="button" class="secondary" data-share-download>Descargar QR</button>
          <button type="button" class="secondary" data-share-native hidden>Más opciones</button>
        </div>
      </div>
    </div>
  `;
}

function flashShareButton(btn, label) {
  if (!btn) return;
  const previous = btn.textContent;
  btn.textContent = label;
  setTimeout(() => { btn.textContent = previous; }, 1600);
}

async function copyShareText(text, btn) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      throw new Error('clipboard');
    }
    flashShareButton(btn, '¡Copiado!');
  } catch {
    const input = btn && btn.closest('[data-gallery-share]')
      ? btn.closest('[data-gallery-share]').querySelector('.gallery-share-link input')
      : null;
    if (input) {
      input.focus();
      input.select();
    }
    flashShareButton(btn, 'Copiá el vínculo');
  }
}

function downloadShareQr(qr, slug) {
  if (!qr || !qr.dataUrl) return;
  const safe = String(slug || 'galeria').replace(/[^a-z0-9_-]+/gi, '-');
  const filename = `galeria-${safe}-qr.png`;
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 512, 512);
    ctx.drawImage(img, 0, 0, 512, 512);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
    }, 'image/png');
  };
  img.onerror = () => {
    const link = document.createElement('a');
    link.href = qr.dataUrl;
    link.download = `galeria-${safe}-qr.gif`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };
  img.src = qr.dataUrl;
}

function bindGalleryShare(root) {
  const scope = root || document;
  scope.querySelectorAll('[data-gallery-share]').forEach((el) => {
    if (el.dataset.bound === '1') return;
    el.dataset.bound = '1';
    const slug = el.dataset.slug;
    const name = el.dataset.name || '';
    const url = galleryClientUrl(slug);
    const qrBox = el.querySelector('[data-share-qr]');
    let qr = null;
    try {
      qr = makeGalleryQr(url);
    } catch (err) {
      qr = null;
    }
    if (qrBox) {
      qrBox.setAttribute('role', 'img');
      qrBox.setAttribute('aria-label', 'Código QR de la galería');
      qrBox.innerHTML = qr ? qr.svg : '<p class="upload-hint">No se pudo generar el QR.</p>';
    }
    const wa = el.querySelector('[data-share-wa]');
    if (wa) wa.href = `https://wa.me/?text=${encodeURIComponent(galleryShareMessage(name, url))}`;
    const nativeBtn = el.querySelector('[data-share-native]');
    if (nativeBtn && typeof navigator.share === 'function') nativeBtn.hidden = false;
    else if (nativeBtn) nativeBtn.remove();
    const copyBtn = el.querySelector('[data-share-copy]');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => copyShareText(url, copyBtn));
    }
    const downloadBtn = el.querySelector('[data-share-download]');
    if (downloadBtn) {
      downloadBtn.addEventListener('click', () => downloadShareQr(qr, slug));
    }
    if (nativeBtn) {
      nativeBtn.addEventListener('click', async () => {
        try {
          await navigator.share({
            title: name || 'Galería de fotos',
            text: galleryShareMessage(name, url),
            url,
          });
        } catch (err) {
          if (err && err.name !== 'AbortError') copyShareText(url, nativeBtn);
        }
      });
    }
  });
}

function ensureGalleryShareModal() {
  let modal = document.getElementById('gallery-share-modal');
  if (modal) return modal;
  modal = document.createElement('div');
  modal.id = 'gallery-share-modal';
  modal.className = 'gallery-share-modal';
  modal.hidden = true;
  modal.innerHTML = `
    <div class="gallery-share-modal-card" role="dialog" aria-modal="true" aria-labelledby="gallery-share-modal-title">
      <div class="gallery-share-modal-head">
        <h2 id="gallery-share-modal-title">Compartir galería</h2>
        <button type="button" class="secondary" data-share-close>Cerrar</button>
      </div>
      <div data-share-modal-body></div>
    </div>
  `;
  document.body.appendChild(modal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal || e.target.closest('[data-share-close]')) closeGalleryShareModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) closeGalleryShareModal();
  });
  return modal;
}

function closeGalleryShareModal() {
  const modal = document.getElementById('gallery-share-modal');
  if (!modal) return;
  modal.hidden = true;
}

function openGalleryShareModal({ name, slug }) {
  const modal = ensureGalleryShareModal();
  const title = modal.querySelector('#gallery-share-modal-title');
  if (title) title.textContent = name ? `Compartir ${name}` : 'Compartir galería';
  const body = modal.querySelector('[data-share-modal-body]');
  body.innerHTML = galleryShareMarkup({ name, slug });
  bindGalleryShare(body);
  modal.hidden = false;
}

window.galleryClientUrl = galleryClientUrl;
window.galleryShareMarkup = galleryShareMarkup;
window.bindGalleryShare = bindGalleryShare;
window.openGalleryShareModal = openGalleryShareModal;
window.closeGalleryShareModal = closeGalleryShareModal;
