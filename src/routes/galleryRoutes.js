const express = require('express');
const galleryController = require('../controllers/galleryController');
const photoController = require('../controllers/photoController');
const selectionController = require('../controllers/selectionController');
const orderController = require('../controllers/orderController');
const watermarkController = require('../controllers/watermarkController');
const { protect } = require('../middleware/authMiddleware');
const { requireStaff } = require('../middleware/staffMiddleware');
const { loadGallery, requireGalleryAccess, acceptGalleryAccessQuery } = require('../middleware/galleryAccessMiddleware');
const upload = require('../middleware/uploadMiddleware');
const { verifyToken } = require('../utils/jwt');
const { sameId } = require('../utils/ids');

const router = express.Router();

// --- Rutas de administración (requieren login de admin) ---
router.post('/', protect, requireStaff, galleryController.createGallery);
router.get('/', protect, requireStaff, galleryController.listMyGalleries);
router.get('/catalog', galleryController.listCatalog);
router.put('/:id', protect, requireStaff, galleryController.updateGallery);
router.delete('/:id', protect, requireStaff, galleryController.deleteGallery);
router.get('/:id/selections', protect, requireStaff, galleryController.getSelections);
router.get('/:id/orders', protect, requireStaff, orderController.listGalleryOrders);
router.get('/:slug/admin-orders', protect, requireStaff, loadGallery, requireGalleryOwner, orderController.listGalleryOrders);

// Subida/borrado de fotos: requiere admin logueado, dueño de la galería (verificado en el controller vía slug)
router.post(
  '/:slug/photos',
  protect,
  requireStaff,
  loadGallery,
  requireGalleryOwner,
  upload.single('photo'),
  photoController.uploadPhoto
);
router.post(
  '/:slug/reprocess-watermark',
  protect,
  requireStaff,
  loadGallery,
  requireGalleryOwner,
  watermarkController.reprocessGallery
);
router.delete(
  '/:slug/photos/:photoId',
  protect,
  requireStaff,
  loadGallery,
  requireGalleryOwner,
  photoController.deletePhoto
);

// --- Rutas públicas / acceso de clientes (por slug, sin cuenta) ---
router.get('/:slug', loadGallery, checkGalleryAccessFlag, galleryController.getGalleryInfo);
router.post('/:slug/unlock', loadGallery, galleryController.unlockGallery);
router.get('/:slug/photos', loadGallery, requireGalleryAccess, photoController.listPhotos);
router.get(
  '/:slug/photos/:photoId/file',
  loadGallery,
  acceptGalleryAccessQuery,
  requireGalleryAccess,
  photoController.downloadGalleryPhoto
);
router.post('/:slug/selections/all', loadGallery, requireGalleryAccess, selectionController.setAllSelections);
router.post('/:slug/selections', loadGallery, requireGalleryAccess, selectionController.toggleSelection);
router.get('/:slug/selections/mine', loadGallery, requireGalleryAccess, selectionController.getMySelections);
router.post('/:slug/orders', loadGallery, requireGalleryAccess, orderController.createOrder);

function requireGalleryOwner(req, res, next) {
  if (!sameId(req.gallery.admin_id, req.user.sub)) {
    return res.status(403).json({ error: 'No sos el dueño de esta galería.' });
  }
  next();
}

function checkGalleryAccessFlag(req, res, next) {
  if (req.gallery.is_public) {
    req.hasGalleryAccess = true;
    return next();
  }
  const header = req.headers['x-gallery-token'] || '';
  try {
    const payload = verifyToken(header);
    req.hasGalleryAccess = payload.type === 'gallery-access' && payload.galleryId === req.gallery.id;
  } catch {
    req.hasGalleryAccess = false;
  }
  next();
}

module.exports = router;
