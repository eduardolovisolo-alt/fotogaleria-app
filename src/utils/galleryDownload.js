function isFreeDownloadEnabled(gallery) {
  if (!gallery) return false;
  const value = gallery.allowFreeDownload ?? gallery.allow_free_download;
  return value === true || value === 1 || value === '1';
}

function galleryPhotoFilePath(slug, photoId, accessToken) {
  const path = `/api/galleries/${encodeURIComponent(slug || '')}/photos/${encodeURIComponent(photoId)}/file`;
  if (!accessToken) return path;
  return `${path}?access=${encodeURIComponent(accessToken)}`;
}

const FREE_DOWNLOAD_ORDER_ERROR = 'Esta galería se descarga sin pedido.';

module.exports = {
  isFreeDownloadEnabled,
  galleryPhotoFilePath,
  FREE_DOWNLOAD_ORDER_ERROR,
};
