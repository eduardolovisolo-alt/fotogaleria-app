const productModel = require('../models/productModel');
const { sameId } = require('../utils/ids');
const { roundMoney } = require('../utils/pricing');

function requireName(name) {
  const trimmed = String(name || '').trim();
  if (!trimmed) return { error: 'El nombre del producto es obligatorio.' };
  return { name: trimmed.slice(0, 150) };
}

async function listMine(req, res) {
  try {
    const products = await productModel.findByAdmin(req.user.sub);
    res.json({ products: products.map(productModel.serialize) });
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
    res.status(201).json({ product: productModel.serialize(product) });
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
    res.json({ product: productModel.serialize(updated) });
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
    await productModel.deleteById(product.id);
    res.json({ message: 'Producto eliminado.' });
  } catch (err) {
    console.error('deleteProduct error:', err);
    res.status(500).json({ error: 'Error al eliminar el producto.' });
  }
}

module.exports = {
  listMine,
  createProduct,
  updateProduct,
  deleteProduct,
};
