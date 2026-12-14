const express = require('express');
const productController = require('../controllers/productController');
const { protect } = require('../middleware/authMiddleware');
const { requireStaff } = require('../middleware/staffMiddleware');
const upload = require('../middleware/uploadMiddleware');

const router = express.Router();

router.get('/', protect, requireStaff, productController.listMine);
router.post('/', protect, requireStaff, productController.createProduct);
router.put('/:id', protect, requireStaff, productController.updateProduct);
router.delete('/:id', protect, requireStaff, productController.deleteProduct);
router.post(
  '/:id/images',
  protect,
  requireStaff,
  upload.array('images', 8),
  productController.uploadImages
);
router.delete('/:id/images', protect, requireStaff, productController.deleteImage);

module.exports = router;
