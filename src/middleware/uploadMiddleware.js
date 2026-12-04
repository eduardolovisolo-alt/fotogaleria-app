const multer = require('multer');

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/pjpeg',
  'image/png',
  'image/x-png',
  'image/webp',
  'image/x-webp',
];
const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 MB

function hasImageExtension(name) {
  return /\.(png|jpe?g|webp)$/i.test(String(name || ''));
}

function isAllowedImage(file) {
  const mime = String(file.mimetype || '').toLowerCase();
  if (ALLOWED_MIME_TYPES.includes(mime)) return true;
  if (!mime || mime === 'application/octet-stream' || mime === 'application/download') {
    return hasImageExtension(file.originalname);
  }
  return mime.startsWith('image/') && hasImageExtension(file.originalname);
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (req, file, cb) => {
    if (!isAllowedImage(file)) {
      return cb(new Error('Formato no permitido. Usá JPG, PNG o WEBP.'));
    }
    cb(null, true);
  },
});

upload.isAllowedImage = isAllowedImage;
module.exports = upload;
