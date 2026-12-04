function bindWatermarkAdmin(session) {
  const form = document.getElementById('watermark-form');
  if (!form || !session) return;

  const logoInput = document.getElementById('wm-logo');
  const clearLogo = document.getElementById('wm-clear-logo');
  const logoStatus = document.getElementById('wm-logo-status');
  const logoThumb = document.getElementById('wm-logo-thumb');
  let hasSavedLogo = false;
  let savedThumb = '';
  let previewObjectUrl = '';
  let localThumbUrl = '';

  function setLogoStatus(text) {
    if (!logoStatus) return;
    logoStatus.textContent = text || '';
  }

  function showThumb(src) {
    if (!logoThumb) return;
    if (src) {
      logoThumb.src = src;
      logoThumb.hidden = false;
    } else {
      logoThumb.removeAttribute('src');
      logoThumb.hidden = true;
    }
  }

  function updateLogoStatus() {
    const selected = logoInput && logoInput.files && logoInput.files[0];
    if (clearLogo && clearLogo.checked) {
      setLogoStatus('Se va a quitar el logo actual.');
      showThumb('');
      return;
    }
    if (selected) {
      setLogoStatus(`Se va a usar: ${selected.name}`);
      if (localThumbUrl) URL.revokeObjectURL(localThumbUrl);
      localThumbUrl = URL.createObjectURL(selected);
      showThumb(localThumbUrl);
      return;
    }
    if (hasSavedLogo) {
      setLogoStatus('Este es el logo guardado. Subí otro archivo para reemplazarlo.');
      showThumb(savedThumb);
      return;
    }
    setLogoStatus('Todavía no hay logo. Subí un PNG, JPG o WEBP.');
    showThumb('');
  }

  async function loadWatermarkPreview() {
    const img = document.getElementById('wm-preview');
    if (!img) return;
    const body = new FormData();
    body.append('text', document.getElementById('wm-text').value.trim() || 'Punto Directo Media');
    body.append('design', document.getElementById('wm-design').value);
    body.append('pattern', document.getElementById('wm-pattern').value);
    body.append('texture', document.getElementById('wm-texture').value);
    if (clearLogo && clearLogo.checked) body.append('clearLogo', '1');
    const selected = logoInput && logoInput.files && logoInput.files[0];
    if (selected && !(clearLogo && clearLogo.checked)) body.append('logo', selected);

    try {
      const res = await fetch('/api/watermark/preview', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.token}` },
        body,
      });
      if (!res.ok) throw new Error('preview');
      const blob = await res.blob();
      if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = URL.createObjectURL(blob);
      img.src = previewObjectUrl;
    } catch {
      img.removeAttribute('src');
    }
  }

  function applySettings(settings) {
    document.getElementById('wm-text').value = settings.text || '';
    document.getElementById('wm-design').value = settings.design || 'text';
    document.getElementById('wm-pattern').value = settings.pattern || 'diagonal';
    document.getElementById('wm-texture').value = settings.texture || 'strong';
    hasSavedLogo = Boolean(settings.logoReady || settings.hasLogo);
    savedThumb = settings.logoThumb || '';
    updateLogoStatus();
  }

  async function loadWatermarkSettings() {
    try {
      const { settings } = await apiRequest('/api/watermark', { token: session.token });
      applySettings(settings);
      loadWatermarkPreview();
    } catch {
      updateLogoStatus();
      loadWatermarkPreview();
    }
  }

  ['wm-text', 'wm-design', 'wm-pattern', 'wm-texture'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', loadWatermarkPreview);
  });

  if (logoInput) {
    logoInput.addEventListener('change', () => {
      if (logoInput.files && logoInput.files[0] && clearLogo) clearLogo.checked = false;
      updateLogoStatus();
      loadWatermarkPreview();
    });
  }

  if (clearLogo) {
    clearLogo.addEventListener('change', () => {
      if (clearLogo.checked && logoInput) logoInput.value = '';
      updateLogoStatus();
      loadWatermarkPreview();
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('wm-save-btn');
    const messageEl = document.getElementById('watermark-message');
    btn.disabled = true;
    btn.textContent = 'Guardando...';
    const body = new FormData();
    body.append('text', document.getElementById('wm-text').value.trim());
    body.append('design', document.getElementById('wm-design').value);
    body.append('pattern', document.getElementById('wm-pattern').value);
    body.append('texture', document.getElementById('wm-texture').value);
    const selected = logoInput && logoInput.files && logoInput.files[0];
    if (selected) body.append('logo', selected);
    else if (clearLogo && clearLogo.checked) body.append('clearLogo', '1');

    try {
      const data = await apiRequest('/api/watermark', { method: 'POST', token: session.token, body, isFormData: true });
      if (logoInput) logoInput.value = '';
      if (clearLogo) clearLogo.checked = false;
      applySettings((data && data.settings) || {});
      if (selected && !(data && data.settings && data.settings.logoReady)) {
        throw new Error('El archivo se eligió pero el servidor no guardó el logo. Probá con un PNG o JPG más liviano.');
      }
      if (typeof showMessage === 'function') {
        showMessage(messageEl, 'Marca de agua guardada. En cada galería podés reaplicarla a las fotos ya subidas.', 'success');
      } else {
        messageEl.textContent = 'Marca de agua guardada.';
        messageEl.className = 'message show success';
      }
      loadWatermarkPreview();
    } catch (err) {
      if (typeof showMessage === 'function') {
        showMessage(messageEl, err.message, 'error');
      } else {
        messageEl.textContent = err.message;
        messageEl.className = 'message show error';
      }
    } finally {
      btn.disabled = false;
      btn.textContent = 'Guardar marca de agua';
    }
  });

  loadWatermarkSettings();
}
