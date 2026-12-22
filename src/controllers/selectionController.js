const selectionModel = require('../models/selectionModel');
const photoModel = require('../models/photoModel');
const { packageHardCap } = require('../utils/pricing');
const { isFreeDownloadEnabled, FREE_DOWNLOAD_ORDER_ERROR } = require('../utils/galleryDownload');

async function toggleSelection(req, res) {
  try {
    const { photoId, clientToken, selected } = req.body;

    if (isFreeDownloadEnabled(req.gallery)) {
      return res.status(400).json({ error: FREE_DOWNLOAD_ORDER_ERROR });
    }
    if (!photoId || !clientToken) {
      return res.status(400).json({ error: 'Falta photoId o clientToken.' });
    }

    const photo = await photoModel.findById(photoId);
    if (!photo || photo.gallery_id !== req.gallery.id) {
      return res.status(404).json({ error: 'Foto no encontrada en esta galería.' });
    }

    if (selected) {
      const current = await selectionModel.findByClient(req.gallery.id, clientToken);
      const cap = packageHardCap(req.gallery);
      const already = current.some((id) => Number(id) === Number(photoId));
      if (cap && current.length >= cap && !already) {
        return res.status(400).json({
          error: `Este paquete incluye ${cap} fotos. Para elegir más, configurá un precio de fotos extra.`,
        });
      }
      await selectionModel.add(req.gallery.id, photoId, clientToken);
    } else {
      await selectionModel.remove(req.gallery.id, photoId, clientToken);
    }

    const current = await selectionModel.findByClient(req.gallery.id, clientToken);
    res.json({ selectedPhotoIds: current });
  } catch (err) {
    console.error('toggleSelection error:', err);
    res.status(500).json({ error: 'Error al guardar la selección.' });
  }
}

async function getMySelections(req, res) {
  try {
    const { clientToken } = req.query;
    if (!clientToken) {
      return res.status(400).json({ error: 'Falta clientToken.' });
    }
    const selectedPhotoIds = await selectionModel.findByClient(req.gallery.id, clientToken);
    res.json({ selectedPhotoIds });
  } catch (err) {
    console.error('getMySelections error:', err);
    res.status(500).json({ error: 'Error al obtener la selección.' });
  }
}

async function setAllSelections(req, res) {
  try {
    const { clientToken, selected } = req.body;
    if (isFreeDownloadEnabled(req.gallery)) {
      return res.status(400).json({ error: FREE_DOWNLOAD_ORDER_ERROR });
    }
    if (!clientToken) {
      return res.status(400).json({ error: 'Falta clientToken.' });
    }
    if (!selected) {
      const selectedPhotoIds = await selectionModel.removeAll(req.gallery.id, clientToken);
      return res.json({ selectedPhotoIds });
    }
    const cap = packageHardCap(req.gallery);
    const selectedPhotoIds = cap
      ? await selectionModel.addUpTo(req.gallery.id, clientToken, cap)
      : await selectionModel.addAll(req.gallery.id, clientToken);
    res.json({ selectedPhotoIds });
  } catch (err) {
    console.error('setAllSelections error:', err);
    res.status(500).json({ error: 'Error al actualizar la selección.' });
  }
}

module.exports = { toggleSelection, getMySelections, setAllSelections };
