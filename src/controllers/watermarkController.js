const { GetObjectCommand, PutObjectCommand } = require('@aws-sdk/client-s3');
const { r2, BUCKET_NAME } = require('../config/r2');
const watermarkModel = require('../models/watermarkModel');
const galleryModel = require('../models/galleryModel');
const photoModel = require('../models/photoModel');
const { watermarkBuffer, previewWatermark, normalizeSettings } = require('../utils/watermark');
const sharp = require('sharp');

const THUMBNAIL_WIDTH = 400;
const PREVIEW_WIDTH = 1600;

async function streamToBuffer(stream) {
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks);
}

async function loadLogoBuffer(logoKey) {
  if (!logoKey) return null;
  try {
    const object = await r2.send(new GetObjectCommand({ Bucket: BUCKET_NAME, Key: logoKey }));
    return streamToBuffer(object.Body);
  } catch (err) {
    console.error('watermark logo load error:', err);
    return null;
  }
}

function logoFromRow(row) {
  if (row && row.logo_png && row.logo_png.length) return row.logo_png;
  return null;
}

async function settingsForAdmin(adminId) {
  try {
    const row = await watermarkModel.findByAdmin(adminId);
    const logoBuffer = logoFromRow(row) || await loadLogoBuffer(row.logo_key);
    return {
      text: row.text,
      pattern: row.pattern,
      texture: row.texture,
      design: row.design,
      logo_key: row.logo_key,
      logoBuffer,
    };
  } catch (err) {
    console.error('watermark settings fallback:', err);
    return {
      text: 'Punto Directo Media',
      pattern: 'diagonal',
      texture: 'strong',
      design: 'text',
      logo_key: null,
      logoBuffer: null,
    };
  }
}

async function logoThumbDataUrl(buffer) {
  if (!buffer || !buffer.length) return null;
  try {
    const jpeg = await sharp(buffer, { failOn: 'none' })
      .rotate()
      .resize({ width: 180, height: 180, fit: 'inside' })
      .jpeg({ quality: 82 })
      .toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString('base64')}`;
  } catch (err) {
    console.error('watermark logo thumb error:', err);
    return null;
  }
}

async function toPublic(row, logoBuffer) {
  const buffer = logoBuffer || logoFromRow(row);
  return {
    text: row.text,
    pattern: row.pattern,
    texture: row.texture,
    design: row.design,
    hasLogo: Boolean(buffer && buffer.length) || Boolean(row.logo_key),
    logoReady: Boolean(buffer && buffer.length),
    logoThumb: await logoThumbDataUrl(buffer),
  };
}

async function getSettings(req, res) {
  try {
    const current = await settingsForAdmin(req.user.sub);
    res.json({ settings: await toPublic(current, current.logoBuffer) });
  } catch (err) {
    console.error('get watermark error:', err);
    res.status(500).json({ error: 'Error al leer la marca de agua.' });
  }
}

async function getLogo(req, res) {
  try {
    const current = await settingsForAdmin(req.user.sub);
    if (!current.logoBuffer) {
      return res.status(404).json({ error: 'No hay un logo guardado.' });
    }
    res.set('Content-Type', 'image/png');
    res.set('Cache-Control', 'no-store');
    res.send(current.logoBuffer);
  } catch (err) {
    console.error('get watermark logo error:', err);
    res.status(500).json({ error: 'Error al leer el logo.' });
  }
}

async function logoPngFromUpload(file) {
  if (!file || !file.buffer) {
    throw new Error('empty');
  }
  return sharp(file.buffer, { failOn: 'none' })
    .rotate()
    .toColorspace('srgb')
    .ensureAlpha()
    .resize({
      width: 1600,
      height: 1600,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .png()
    .toBuffer();
}

function fieldValue(req, name) {
  if (req.body && req.body[name] != null && req.body[name] !== '') return req.body[name];
  if (req.query && req.query[name] != null && req.query[name] !== '') return req.query[name];
  return undefined;
}

async function saveSettings(req, res) {
  try {
    const current = await watermarkModel.findByAdmin(req.user.sub);
    const incoming = normalizeSettings({
      text: req.body.text,
      pattern: req.body.pattern,
      texture: req.body.texture,
      design: req.body.design,
    });

    let logoKey = current.logo_key || null;
    let logoPng = null;
    const clearLogo = req.body.clearLogo === '1' || req.body.clearLogo === true;
    if (req.file) {
      try {
        logoPng = await logoPngFromUpload(req.file);
      } catch (err) {
        console.error('watermark logo convert error:', err);
        return res.status(400).json({ error: 'No se pudo leer el logo. Usá un PNG, JPG o WEBP válido.' });
      }
      logoKey = `watermarks/${req.user.sub}/logo.png`;
      if (BUCKET_NAME) {
        try {
          await r2.send(new PutObjectCommand({
            Bucket: BUCKET_NAME,
            Key: logoKey,
            Body: logoPng,
            ContentType: 'image/png',
          }));
        } catch (err) {
          console.error('watermark logo r2 save error:', err);
        }
      }
    }

    const saved = await watermarkModel.upsert(req.user.sub, {
      text: incoming.text,
      pattern: incoming.pattern,
      texture: incoming.texture,
      design: incoming.design,
      logoKey,
      logoPng,
      clearLogo: req.file ? false : clearLogo,
    });
    const logoBuffer = logoFromRow(saved) || logoPng || await loadLogoBuffer(saved.logo_key);
    if (req.file && !(logoBuffer && logoBuffer.length)) {
      return res.status(500).json({ error: 'El logo se recibió pero no se pudo guardar. Probá de nuevo.' });
    }
    res.json({ settings: await toPublic(saved, logoBuffer) });
  } catch (err) {
    console.error('save watermark error:', err);
    const message = /credentials|access|bucket|nosuch|invalidaccess/i.test(String(err.message || ''))
      ? 'No se pudo guardar el logo en el almacenamiento. Revisá la configuración de R2.'
      : 'Error al guardar la marca de agua.';
    res.status(500).json({ error: message });
  }
}

async function preview(req, res) {
  try {
    const current = await settingsForAdmin(req.user.sub);
    let logoBuffer = current.logoBuffer;
    if (req.file) {
      try {
        logoBuffer = await logoPngFromUpload(req.file);
      } catch (err) {
        console.error('watermark preview logo error:', err);
        return res.status(400).json({ error: 'No se pudo leer el logo. Usá un PNG, JPG o WEBP válido.' });
      }
    }
    const design = fieldValue(req, 'design') || current.design;
    if (design === 'text' || fieldValue(req, 'clearLogo') === '1') {
      logoBuffer = null;
    }
    const settings = normalizeSettings({
      ...current,
      text: fieldValue(req, 'text') || current.text,
      pattern: fieldValue(req, 'pattern') || current.pattern,
      texture: fieldValue(req, 'texture') || current.texture,
      design,
      logoBuffer,
    });
    const jpeg = await previewWatermark(settings);
    res.set('Content-Type', 'image/jpeg');
    res.send(jpeg);
  } catch (err) {
    console.error('preview watermark error:', err);
    res.status(500).json({ error: 'Error al generar la vista previa.' });
  }
}

async function getObjectBuffer(key) {
  const object = await r2.send(new GetObjectCommand({ Bucket: BUCKET_NAME, Key: key }));
  return streamToBuffer(object.Body);
}

async function loadSourceBuffer(photo) {
  const keys = [photo.original_key, photo.preview_key, photo.thumbnail_key].filter(Boolean);
  let lastError;
  for (const key of keys) {
    try {
      return await getObjectBuffer(key);
    } catch (err) {
      lastError = err;
    }
  }
  const name = photo.file_name || photo.id;
  throw new Error(`No se pudo leer ${name} en el almacenamiento${lastError?.message ? `: ${lastError.message}` : '.'}`);
}

function contentTypeFor(photo) {
  const name = String(photo.file_name || '').toLowerCase();
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

async function encodeForPhoto(buffer, photo) {
  const type = contentTypeFor(photo);
  if (type === 'image/png') return sharp(buffer).png().toBuffer();
  if (type === 'image/webp') return sharp(buffer).webp({ quality: 84 }).toBuffer();
  return sharp(buffer).jpeg({ quality: 84 }).toBuffer();
}

async function applyToPhoto(photo, settings) {
  if (!photo.thumbnail_key) {
    throw new Error(`La foto ${photo.file_name || photo.id} no tiene miniatura.`);
  }

  const sourceBuffer = await loadSourceBuffer(photo);
  const thumbnailRaw = await sharp(sourceBuffer)
    .rotate()
    .resize({ width: THUMBNAIL_WIDTH, withoutEnlargement: true })
    .toBuffer();
  const previewRaw = await sharp(sourceBuffer)
    .rotate()
    .resize({ width: PREVIEW_WIDTH, withoutEnlargement: true })
    .toBuffer();

  const [thumbnailMarked, previewMarked] = await Promise.all([
    watermarkBuffer(thumbnailRaw, settings),
    watermarkBuffer(previewRaw, settings),
  ]);
  const thumbnailBuffer = await encodeForPhoto(thumbnailMarked, photo);
  const previewBuffer = await encodeForPhoto(previewMarked, photo);
  const contentType = contentTypeFor(photo);

  await r2.send(new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: photo.thumbnail_key,
    Body: thumbnailBuffer,
    ContentType: contentType,
  }));
  if (photo.preview_key) {
    await r2.send(new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: photo.preview_key,
      Body: previewBuffer,
      ContentType: contentType,
    }));
  }
}

async function reprocessGallery(req, res) {
  try {
    const gallery = req.gallery;
    const settings = await settingsForAdmin(gallery.admin_id);
    const photos = await photoModel.findByGallery(gallery.id);
    if (!photos.length) {
      return res.status(400).json({
        error: 'Esta galería no tiene fotos para marcar.',
        done: 0,
        failed: 0,
      });
    }

    let done = 0;
    let failed = 0;
    let lastError = '';
    for (const photo of photos) {
      try {
        await applyToPhoto(photo, settings);
        done += 1;
      } catch (err) {
        console.error('reprocess photo error:', err);
        failed += 1;
        lastError = `${photo.file_name || photo.id}: ${err.message || 'error desconocido'}`;
      }
    }

    if (done === 0) {
      return res.status(500).json({
        error: `No se pudo aplicar la marca de agua a ninguna foto. ${lastError}`.trim(),
        done,
        failed,
      });
    }

    const extra = failed ? ` ${failed} fallaron. ${lastError}` : '';
    res.json({
      message: `Marca de agua aplicada a ${done} foto(s).${extra}`.trim(),
      done,
      failed,
    });
  } catch (err) {
    console.error('reprocess gallery error:', err);
    res.status(500).json({ error: err.message || 'Error al reaplicar la marca de agua.' });
  }
}

module.exports = {
  getSettings,
  getLogo,
  saveSettings,
  preview,
  reprocessGallery,
  settingsForAdmin,
};
