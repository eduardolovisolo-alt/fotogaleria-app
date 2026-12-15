const { randomUUID } = require('crypto');
const sharp = require('sharp');
const { PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const productModel = require('../models/productModel');
const galleryModel = require('../models/galleryModel');
const { sameId, normalizePositiveIds } = require('../utils/ids');
const { roundMoney } = require('../utils/pricing');
const { r2, BUCKET_NAME } = require('../config/r2');

const SIGNED_URL_TTL_SECONDS = 60 * 60;
const PRODUCT_IMAGE_WIDTH = 1400;

function requireName(name) {
  const trimmed = String(name || '').trim();
  if (!trimmed) return { error: 'El nombre del producto es obligatorio.' };
  return { name: trimmed.slice(0, 150) };
}

async function signImageKeys(keys) {
  if (!BUCKET_NAME) return [];
  const list = productModel.parseImageKeys(keys);
  return Promise.all(list.map((key) => (
    getSignedUrl(r2, new GetObjectCommand({ Bucket: BUCKET_NAME, Key: key }), { expiresIn: SIGNED_URL_TTL_SECONDS })
      .catch(() => null)
  ))).then((urls) => urls.filter(Boolean));
}

async function withImageUrls(row) {
  const product = productModel.serialize(row);
  if (!product) return null;
  product.imageUrls = await signImageKeys(product.imageKeys);
  return product;
}

async function ownedGalleryIds(adminId, requested) {
  const galleries = await galleryModel.findByAdmin(adminId);
  const allowed = new Set(galleries.map((gallery) => Number(gallery.id)));
  return normalizePositiveIds(requested).filter((id) => allowed.has(id));
}

async function withAssignments(row, galleryIds) {
  const product = await withImageUrls(row);
  if (!product) return null;
  product.galleryIds = Array.isArray(galleryIds)
    ? galleryIds
    : await productModel.findGalleryIdsByProduct(product.id);
  return product;
}

async function deleteStoredImages(keys) {
  if (!BUCKET_NAME) return;
  await Promise.all(productModel.parseImageKeys(keys).map((key) => (
    r2.send(new DeleteObjectCommand({ Bucket: BUCKET_NAME, Key: key })).catch(() => null)
  )));
}

async function listMine(req, res) {
  try {
    const products = await productModel.findByAdmin(req.user.sub);
    const galleryMap = await productModel.mapGalleryIdsByProductIds(products.map((row) => row.id));
    res.json({
      products: await Promise.all(products.map((row) => (
        withAssignments(row, galleryMap.get(Number(row.id)) || [])
      ))),
    });
  } catch (err) {
    console.error('listProducts error:', err);
    res.status(500).json({ error: 'Error al listar los productos.' });
  }
}

async function createProduct(req, res) {
  try {
    const named = requireName(req.body.name);
    if (named.error) return res.status(400).json({ error: named.error });
    if (req.body.price !== undefined && req.body.price !== '' && Number(req.body.price) < 0) {
      return res.status(400).json({ error: 'El precio no puede ser negativo.' });
    }
    const product = await productModel.create({
      adminId: req.user.sub,
      name: named.name,
      description: String(req.body.description || '').trim().slice(0, 500),
      price: roundMoney(req.body.price),
      active: req.body.active !== false,
    });
    const galleryIds = await ownedGalleryIds(req.user.sub, req.body.galleryIds);
    await productModel.setProductGalleries(product.id, galleryIds);
    res.status(201).json({ product: await withAssignments(product, galleryIds) });
  } catch (err) {
    console.error('createProduct error:', err);
    res.status(500).json({ error: 'Error al crear el producto.' });
  }
}

async function updateProduct(req, res) {
  try {
    const product = await productModel.findById(req.params.id);
    if (!product || !sameId(product.admin_id, req.user.sub)) {
      return res.status(404).json({ error: 'Producto no encontrado.' });
    }
    let name;
    if (req.body.name !== undefined) {
      const named = requireName(req.body.name);
      if (named.error) return res.status(400).json({ error: named.error });
      name = named.name;
    }
    if (req.body.price !== undefined && req.body.price !== '' && Number(req.body.price) < 0) {
      return res.status(400).json({ error: 'El precio no puede ser negativo.' });
    }
    const updated = await productModel.update(product.id, {
      name,
      description: req.body.description !== undefined
        ? String(req.body.description || '').trim().slice(0, 500)
        : undefined,
      price: req.body.price !== undefined ? req.body.price : undefined,
      active: req.body.active,
    });
    let galleryIds;
    if (req.body.galleryIds !== undefined) {
      galleryIds = await ownedGalleryIds(req.user.sub, req.body.galleryIds);
      await productModel.setProductGalleries(product.id, galleryIds);
    }
    res.json({ product: await withAssignments(updated, galleryIds) });
  } catch (err) {
    console.error('updateProduct error:', err);
    res.status(500).json({ error: 'Error al actualizar el producto.' });
  }
}

async function deleteProduct(req, res) {
  try {
    const product = await productModel.findById(req.params.id);
    if (!product || !sameId(product.admin_id, req.user.sub)) {
      return res.status(404).json({ error: 'Producto no encontrado.' });
    }
    await deleteStoredImages(product.image_keys);
    await productModel.deleteById(product.id);
    res.json({ message: 'Producto eliminado.' });
  } catch (err) {
    console.error('deleteProduct error:', err);
    res.status(500).json({ error: 'Error al eliminar el producto.' });
  }
}

function fileExt(file) {
  const mime = String(file.mimetype || '').toLowerCase();
  if (mime.includes('png')) return 'png';
  if (mime.includes('webp')) return 'webp';
  return 'jpg';
}

async function uploadImages(req, res) {
  try {
    const product = await productModel.findById(req.params.id);
    if (!product || !sameId(product.admin_id, req.user.sub)) {
      return res.status(404).json({ error: 'Producto no encontrado.' });
    }
    const files = req.files || [];
    if (!files.length) {
      return res.status(400).json({ error: 'No se recibió ninguna foto.' });
    }
    if (!BUCKET_NAME) {
      return res.status(500).json({ error: 'Falta configurar el almacenamiento de fotos (R2).' });
    }
    const current = productModel.parseImageKeys(product.image_keys);
    if (current.length + files.length > productModel.MAX_PRODUCT_IMAGES) {
      return res.status(400).json({
        error: `Podés subir hasta ${productModel.MAX_PRODUCT_IMAGES} fotos por producto.`,
      });
    }
    const nextKeys = [...current];
    for (const file of files) {
      const ext = fileExt(file);
      const key = `products/${req.user.sub}/${product.id}/${randomUUID()}.${ext}`;
      const body = await sharp(file.buffer)
        .rotate()
        .resize({ width: PRODUCT_IMAGE_WIDTH, withoutEnlargement: true })
        .toFormat(ext === 'png' ? 'png' : ext === 'webp' ? 'webp' : 'jpeg', { quality: 86 })
        .toBuffer();
      await r2.send(new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
        Body: body,
        ContentType: file.mimetype || 'image/jpeg',
      }));
      nextKeys.push(key);
    }
    const updated = await productModel.update(product.id, { imageKeys: nextKeys });
    res.json({ product: await withImageUrls(updated) });
  } catch (err) {
    console.error('uploadProductImages error:', err);
    res.status(500).json({ error: 'Error al subir las fotos del producto.' });
  }
}

async function deleteImage(req, res) {
  try {
    const product = await productModel.findById(req.params.id);
    if (!product || !sameId(product.admin_id, req.user.sub)) {
      return res.status(404).json({ error: 'Producto no encontrado.' });
    }
    const key = String(req.body.key || req.params.key || '').trim();
    const current = productModel.parseImageKeys(product.image_keys);
    if (!key || !current.includes(key)) {
      return res.status(404).json({ error: 'Foto no encontrada.' });
    }
    await deleteStoredImages([key]);
    const updated = await productModel.update(product.id, {
      imageKeys: current.filter((item) => item !== key),
    });
    res.json({ product: await withImageUrls(updated) });
  } catch (err) {
    console.error('deleteProductImage error:', err);
    res.status(500).json({ error: 'Error al eliminar la foto del producto.' });
  }
}

module.exports = {
  listMine,
  createProduct,
  updateProduct,
  deleteProduct,
  uploadImages,
  deleteImage,
  withImageUrls,
};
