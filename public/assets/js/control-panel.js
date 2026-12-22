function bindControlPanel(session) {
  if (!session) return;

  let panelGalleries = [];
  let panelProducts = [];
  let editingProductId = null;
  let pendingProductFiles = [];
  let existingProductImages = [];

  const tabs = Array.from(document.querySelectorAll('.panel-tab'));
  const sections = {
    watermark: document.getElementById('tab-watermark'),
    pricing: document.getElementById('tab-pricing'),
    products: document.getElementById('tab-products'),
  };

  function showTab(name) {
    const key = sections[name] ? name : 'watermark';
    tabs.forEach((tab) => tab.classList.toggle('active', tab.dataset.tab === key));
    Object.entries(sections).forEach(([id, el]) => {
      if (el) el.hidden = id !== key;
    });
    if (window.location.hash !== `#${key}`) {
      history.replaceState(null, '', `#${key}`);
    }
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => showTab(tab.dataset.tab));
  });
  window.addEventListener('hashchange', () => showTab(window.location.hash.replace('#', '')));
  const start = window.location.hash.replace('#', '');
  showTab(start === 'marca-de-agua' ? 'watermark' : start);

  function money(value) {
    return typeof formatMoneyAR === 'function' ? formatMoneyAR(value) : Number(value || 0).toLocaleString('es-AR');
  }

  function readTiers(prefix) {
    return [1, 2].map((i) => ({
      min: document.getElementById(`${prefix}-min-${i}`).value,
      percent: document.getElementById(`${prefix}-pct-${i}`).value,
    }));
  }

  function selectedGalleryProductIds(galleryId) {
    const card = document.querySelector(`[data-gallery="${galleryId}"]`);
    if (!card) return [];
    return Array.from(card.querySelectorAll('[data-gallery-product]:checked')).map((el) => Number(el.value));
  }

  function selectedProductGalleryIds() {
    return Array.from(document.querySelectorAll('[data-product-gallery]:checked')).map((el) => Number(el.value));
  }

  function galleryNamesForProduct(product) {
    const ids = new Set((product.galleryIds || []).map(Number));
    const names = panelGalleries.filter((gallery) => ids.has(Number(gallery.id))).map((gallery) => gallery.name);
    if (!names.length) return 'Ninguna galería';
    if (names.length <= 2) return names.join(', ');
    return `${names.length} galerías`;
  }

  function renderGalleryProductPicks(gallery) {
    if (!panelProducts.length) {
      return '<p class="upload-hint" style="margin-top:16px;">Todavía no hay productos extra. Cargalos en Productos extra y volvé a activarlos acá.</p>';
    }
    const assigned = new Set((gallery.productIds || []).map(Number));
    return `
      <p class="subtitle" style="margin:16px 0 8px;">Productos extra en esta galería</p>
      <div class="gallery-product-picks">
        ${panelProducts.map((product) => `
          <label class="checkbox-field">
            <input type="checkbox" data-gallery-product value="${product.id}" ${assigned.has(Number(product.id)) ? 'checked' : ''} />
            ${product.name}${product.active ? '' : ' (oculto)'}
          </label>
        `).join('')}
      </div>
      <p class="upload-hint">Solo los tildados se ven en esta galería y se pueden pedir al confirmar.</p>
    `;
  }

  function renderProductGalleryPicks(selectedIds) {
    const box = document.getElementById('product-galleries');
    if (!box) return;
    const selected = new Set((selectedIds || []).map(Number));
    if (!panelGalleries.length) {
      box.innerHTML = '<p class="upload-hint">Todavía no tenés galerías. Creá una y después asigná este producto.</p>';
      return;
    }
    box.innerHTML = panelGalleries.map((gallery) => `
      <label class="checkbox-field">
        <input type="checkbox" data-product-gallery value="${gallery.id}" ${selected.has(Number(gallery.id)) ? 'checked' : ''} />
        ${gallery.name}
      </label>
    `).join('');
  }

  function renderGalleryCard(gallery) {
    const mode = gallery.saleMode === 'package' ? 'package' : 'individual';
    const tiers = gallery.discountTiers || [];
    const prefix = `g${gallery.id}`;
    return `
      <details class="settings-fold" data-gallery="${gallery.id}">
        <summary>${gallery.name} <span class="meta" style="font-weight:400; color:var(--text-muted); font-size:0.82rem;">${typeof formatSaleHint === 'function' ? formatSaleHint(gallery) : ''}</span></summary>
        <div class="message" id="${prefix}-message"></div>
        ${typeof galleryShareMarkup === 'function' ? galleryShareMarkup(gallery) : ''}
        <div class="free-download-box ${gallery.allowFreeDownload ? 'active' : ''}">
          <div>
            <h3>Descarga libre</h3>
            <p>${gallery.allowFreeDownload
              ? 'Quienes entren a la galería pueden bajar las originales, una por una o todas juntas, sin elegir ni pagar. Los precios y productos extra quedan ocultos.'
              : 'Habilitalo si no hace falta que elijan fotos, paguen ni esperen que liberes el pedido. Van a poder bajar la galería o cada foto al toque.'}</p>
          </div>
          <button type="button" class="${gallery.allowFreeDownload ? 'primary' : 'secondary'}" data-free-download="${gallery.id}" data-enabled="${gallery.allowFreeDownload ? '1' : '0'}">
            ${gallery.allowFreeDownload ? 'Desactivar descarga' : 'Habilitar descarga'}
          </button>
        </div>
        <div class="sale-mode-grid">
          <button type="button" class="sale-mode-card ${mode === 'individual' ? 'active' : ''}" data-mode="individual" data-id="${gallery.id}">
            <h3>Venta individual</h3>
            <p>Cada persona elige y paga sus fotos, con descuento por cantidad. Ideal para fiestas de fin de año.</p>
          </button>
          <button type="button" class="sale-mode-card ${mode === 'package' ? 'active' : ''}" data-mode="package" data-id="${gallery.id}">
            <h3>Paquete con límite</h3>
            <p>El cliente elige hasta X fotos. Las extras se cobran aparte. Ideal para casamiento o 15.</p>
          </button>
        </div>
        <div class="mode-fields" data-show="individual" ${mode === 'individual' ? '' : 'hidden'}>
          <div class="field" style="margin-top:14px;">
            <label for="${prefix}-price">Precio por foto</label>
            <input type="number" id="${prefix}-price" min="0" step="0.01" value="${gallery.pricePerPhoto || ''}" placeholder="Ej: 3000" />
          </div>
          <p class="subtitle" style="margin:16px 0 0;">Descuento por cantidad</p>
          <div class="discount-row">
            <div class="field">
              <label for="${prefix}-min-1">A partir de (fotos)</label>
              <input type="number" id="${prefix}-min-1" min="2" step="1" value="${tiers[0]?.min || ''}" placeholder="Ej: 5" />
            </div>
            <div class="field">
              <label for="${prefix}-pct-1">Descuento %</label>
              <input type="number" id="${prefix}-pct-1" min="1" max="80" step="1" value="${tiers[0]?.percent || ''}" placeholder="Ej: 10" />
            </div>
          </div>
          <div class="discount-row">
            <div class="field">
              <label for="${prefix}-min-2">A partir de (fotos)</label>
              <input type="number" id="${prefix}-min-2" min="2" step="1" value="${tiers[1]?.min || ''}" placeholder="Ej: 10" />
            </div>
            <div class="field">
              <label for="${prefix}-pct-2">Descuento %</label>
              <input type="number" id="${prefix}-pct-2" min="1" max="80" step="1" value="${tiers[1]?.percent || ''}" placeholder="Ej: 20" />
            </div>
          </div>
        </div>
        <div class="mode-fields" data-show="package" ${mode === 'package' ? '' : 'hidden'}>
          <div class="field" style="margin-top:14px;">
            <label for="${prefix}-limit">Fotos incluidas en el paquete</label>
            <input type="number" id="${prefix}-limit" min="1" step="1" value="${gallery.selectionLimit || ''}" placeholder="Ej: 50" />
          </div>
          <div class="field" style="margin-top:14px;">
            <label for="${prefix}-pack">Precio del paquete (0 si ya está cobrado)</label>
            <input type="number" id="${prefix}-pack" min="0" step="0.01" value="${gallery.packagePrice || ''}" placeholder="Ej: 150000" />
          </div>
          <div class="field" style="margin-top:14px;">
            <label for="${prefix}-extra">Precio de cada foto extra</label>
            <input type="number" id="${prefix}-extra" min="0" step="0.01" value="${gallery.extraPhotoPrice || ''}" placeholder="Ej: 2500 — vacío = no se pueden elegir más" />
          </div>
          <p class="upload-hint">Si dejás el extra vacío, el cliente no puede elegir más fotos que las del paquete.</p>
        </div>
        ${renderGalleryProductPicks(gallery)}
        <button type="button" class="secondary" data-save="${gallery.id}" style="margin-top:16px;">Guardar esta galería</button>
      </details>
    `;
  }

  function setMode(card, mode) {
    card.querySelectorAll('.sale-mode-card').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });
    card.querySelectorAll('.mode-fields').forEach((el) => {
      el.hidden = el.dataset.show !== mode;
    });
  }

  function paintGalleries() {
    const list = document.getElementById('pricing-list');
    const empty = document.getElementById('pricing-empty');
    empty.style.display = panelGalleries.length ? 'none' : 'block';
    list.innerHTML = panelGalleries.map(renderGalleryCard).join('');
    list.querySelectorAll('.sale-mode-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        const card = btn.closest('[data-gallery]');
        setMode(card, btn.dataset.mode);
      });
    });
    list.querySelectorAll('[data-save]').forEach((btn) => {
      btn.addEventListener('click', () => saveGallery(Number(btn.dataset.save)));
    });
    list.querySelectorAll('[data-free-download]').forEach((btn) => {
      btn.addEventListener('click', () => toggleFreeDownload(Number(btn.dataset.freeDownload), btn.dataset.enabled !== '1'));
    });
    if (typeof bindGalleryShare === 'function') bindGalleryShare(list);
  }

  async function loadPanel(openGalleryId) {
    try {
      const [{ galleries }, { products }] = await Promise.all([
        apiRequest('/api/galleries', { token: session.token }),
        apiRequest('/api/products', { token: session.token }),
      ]);
      panelGalleries = galleries || [];
      panelProducts = products || [];
      paintGalleries();
      renderProducts(panelProducts);
      if (openGalleryId) {
        const next = document.querySelector(`[data-gallery="${openGalleryId}"]`);
        if (next) next.open = true;
      }
      if (!editingProductId) renderProductGalleryPicks([]);
    } catch (err) {
      if (typeof showMessage === 'function') {
        showMessage(document.getElementById('pricing-message') || document.getElementById('product-message'), err.message, 'error');
      }
    }
  }

  async function toggleFreeDownload(id, enable) {
    const prefix = `g${id}`;
    const messageEl = document.getElementById(`${prefix}-message`);
    try {
      await apiRequest(`/api/galleries/${id}`, {
        method: 'PUT',
        token: session.token,
        body: { allowFreeDownload: enable },
      });
      await loadPanel(id);
      const savedMessage = document.getElementById(`${prefix}-message`);
      if (typeof showMessage === 'function' && savedMessage) {
        showMessage(
          savedMessage,
          enable
            ? 'Descarga libre activada. Quienes entren a la galería pueden bajar las originales sin pedido.'
            : 'Descarga libre desactivada. La galería volvió al flujo de selección y pedido.',
          'success'
        );
      }
    } catch (err) {
      if (typeof showMessage === 'function') {
        showMessage(messageEl, err.message, 'error');
      }
    }
  }

  async function saveGallery(id) {
    const card = document.querySelector(`[data-gallery="${id}"]`);
    if (!card) return;
    const prefix = `g${id}`;
    const modeBtn = card.querySelector('.sale-mode-card.active');
    const saleMode = modeBtn ? modeBtn.dataset.mode : 'individual';
    const messageEl = document.getElementById(`${prefix}-message`);
    const body = { saleMode };
    if (saleMode === 'package') {
      body.selectionLimit = document.getElementById(`${prefix}-limit`).value;
      body.packagePrice = document.getElementById(`${prefix}-pack`).value;
      body.extraPhotoPrice = document.getElementById(`${prefix}-extra`).value;
      if (!body.selectionLimit) {
        if (typeof showMessage === 'function') {
          showMessage(messageEl, 'Indicá cuántas fotos incluye el paquete.', 'error');
        }
        return;
      }
    } else {
      body.pricePerPhoto = document.getElementById(`${prefix}-price`).value;
      body.discountTiers = readTiers(prefix);
    }
    body.productIds = selectedGalleryProductIds(id);
    try {
      await apiRequest(`/api/galleries/${id}`, {
        method: 'PUT',
        token: session.token,
        body,
      });
      await loadPanel(id);
      const savedMessage = document.getElementById(`${prefix}-message`);
      if (typeof showMessage === 'function' && savedMessage) {
        showMessage(savedMessage, 'Configuración guardada.', 'success');
      }
    } catch (err) {
      if (typeof showMessage === 'function') {
        showMessage(messageEl, err.message, 'error');
      }
    }
  }

  function renderProducts(products) {
    const list = document.getElementById('product-list');
    const empty = document.getElementById('product-empty');
    empty.style.display = products.length ? 'none' : 'block';
    list.innerHTML = products.map((product) => {
      const thumb = (product.imageUrls && product.imageUrls[0])
        ? `<img class="product-row-thumb" src="${product.imageUrls[0]}" alt="" />`
        : '<div class="product-row-thumb"></div>';
      return `
      <div class="product-row" data-product="${product.id}">
        ${thumb}
        <div>
          <h3>${product.name}${product.active ? '' : ' <span class="badge private">Oculto</span>'}</h3>
          <p>${product.description || ''} · $${money(product.price)}${(product.imageUrls || []).length ? ` · ${product.imageUrls.length} foto${product.imageUrls.length === 1 ? '' : 's'}` : ''} · ${galleryNamesForProduct(product)}</p>
        </div>
        <button type="button" class="secondary" data-edit="${product.id}">Editar</button>
        <button type="button" class="secondary" data-delete-product="${product.id}">Eliminar</button>
      </div>
    `;
    }).join('');
    list.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => fillProductForm(products.find((p) => Number(p.id) === Number(btn.dataset.edit))));
    });
    list.querySelectorAll('[data-delete-product]').forEach((btn) => {
      btn.addEventListener('click', () => deleteProduct(btn.dataset.deleteProduct));
    });
  }

  function renderProductImagePreviews() {
    const box = document.getElementById('product-image-previews');
    if (!box) return;
    const existing = existingProductImages.map((item) => `
      <div class="product-image-thumb">
        <img src="${item.url}" alt="" />
        <button type="button" data-remove-key="${item.key}" title="Quitar">✕</button>
      </div>
    `).join('');
    const pending = pendingProductFiles.map((file, index) => `
      <div class="product-image-thumb">
        <img src="${URL.createObjectURL(file)}" alt="" />
        <button type="button" data-remove-pending="${index}" title="Quitar">✕</button>
      </div>
    `).join('');
    box.innerHTML = existing + pending;
    box.querySelectorAll('[data-remove-key]').forEach((btn) => {
      btn.addEventListener('click', () => removeExistingProductImage(btn.dataset.removeKey));
    });
    box.querySelectorAll('[data-remove-pending]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pendingProductFiles.splice(Number(btn.dataset.removePending), 1);
        renderProductImagePreviews();
      });
    });
  }

  async function removeExistingProductImage(key) {
    if (!editingProductId) return;
    try {
      const { product } = await apiRequest(`/api/products/${editingProductId}/images`, {
        method: 'DELETE',
        token: session.token,
        body: { key },
      });
      existingProductImages = (product.imageKeys || []).map((imageKey, i) => ({
        key: imageKey,
        url: (product.imageUrls || [])[i] || '',
      }));
      renderProductImagePreviews();
      loadPanel();
    } catch (err) {
      if (typeof showMessage === 'function') {
        showMessage(document.getElementById('product-message'), err.message, 'error');
      }
    }
  }

  function fillProductForm(product) {
    if (!product) return;
    editingProductId = product.id;
    pendingProductFiles = [];
    existingProductImages = (product.imageKeys || []).map((key, i) => ({
      key,
      url: (product.imageUrls || [])[i] || '',
    }));
    document.getElementById('product-name').value = product.name || '';
    document.getElementById('product-description').value = product.description || '';
    document.getElementById('product-price').value = product.price || '';
    document.getElementById('product-active').checked = product.active !== false;
    document.getElementById('product-images').value = '';
    document.getElementById('product-save-btn').textContent = 'Guardar cambios';
    renderProductImagePreviews();
    renderProductGalleryPicks(product.galleryIds || []);
    showTab('products');
    document.getElementById('product-name').focus();
  }

  function resetProductForm() {
    editingProductId = null;
    pendingProductFiles = [];
    existingProductImages = [];
    document.getElementById('product-form').reset();
    document.getElementById('product-active').checked = true;
    document.getElementById('product-save-btn').textContent = 'Agregar producto';
    renderProductImagePreviews();
    renderProductGalleryPicks([]);
  }

  async function deleteProduct(id) {
    if (!confirm('¿Eliminar este producto? Los pedidos ya hechos lo conservan.')) return;
    try {
      await apiRequest(`/api/products/${id}`, { method: 'DELETE', token: session.token });
      if (Number(editingProductId) === Number(id)) resetProductForm();
      loadPanel();
    } catch (err) {
      if (typeof showMessage === 'function') {
        showMessage(document.getElementById('product-message'), err.message, 'error');
      }
    }
  }

  document.getElementById('product-images').addEventListener('change', (e) => {
    const files = Array.from(e.target.files || []);
    const remaining = Math.max(0, 8 - existingProductImages.length - pendingProductFiles.length);
    pendingProductFiles = pendingProductFiles.concat(files.slice(0, remaining));
    e.target.value = '';
    renderProductImagePreviews();
  });

  async function uploadPendingProductImages(productId) {
    if (!pendingProductFiles.length) return;
    const formData = new FormData();
    pendingProductFiles.forEach((file) => formData.append('images', file));
    await apiRequest(`/api/products/${productId}/images`, {
      method: 'POST',
      token: session.token,
      body: formData,
      isFormData: true,
    });
  }

  document.getElementById('product-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('product-save-btn');
    const messageEl = document.getElementById('product-message');
    btn.disabled = true;
    const body = {
      name: document.getElementById('product-name').value.trim(),
      description: document.getElementById('product-description').value.trim(),
      price: document.getElementById('product-price').value,
      active: document.getElementById('product-active').checked,
      galleryIds: selectedProductGalleryIds(),
    };
    try {
      let productId = editingProductId;
      if (editingProductId) {
        await apiRequest(`/api/products/${editingProductId}`, { method: 'PUT', token: session.token, body });
      } else {
        const created = await apiRequest('/api/products', { method: 'POST', token: session.token, body });
        productId = created.product && created.product.id;
      }
      if (productId) await uploadPendingProductImages(productId);
      resetProductForm();
      if (typeof showMessage === 'function') {
        showMessage(messageEl, 'Producto guardado.', 'success');
      }
      loadPanel();
    } catch (err) {
      if (typeof showMessage === 'function') {
        showMessage(messageEl, err.message, 'error');
      }
    } finally {
      btn.disabled = false;
    }
  });

  loadPanel();
}
