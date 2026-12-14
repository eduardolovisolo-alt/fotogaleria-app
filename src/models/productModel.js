const pool = require('../config/db');
const { roundMoney } = require('../utils/pricing');
const {
  MAX_PRODUCT_IMAGES,
  parseImageKeys,
  stringifyImageKeys,
} = require('../utils/productImages');

function serialize(row) {
  if (!row) return null;
  return {
    id: row.id,
    adminId: row.admin_id,
    name: row.name,
    description: row.description || '',
    price: Number(row.price) || 0,
    active: row.active !== 0,
    sortOrder: Number(row.sort_order) || 0,
    imageKeys: parseImageKeys(row.image_keys),
    imageUrls: Array.isArray(row.imageUrls) ? row.imageUrls : [],
    createdAt: row.created_at,
  };
}

async function create({ adminId, name, description, price, active = true, imageKeys }) {
  const [result] = await pool.query(
    `INSERT INTO products (admin_id, name, description, price, active, image_keys)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      adminId,
      name,
      description || null,
      roundMoney(price),
      active === false ? 0 : 1,
      stringifyImageKeys(imageKeys),
    ]
  );
  return findById(result.insertId);
}

async function findById(id) {
  const [rows] = await pool.query('SELECT * FROM products WHERE id = ? LIMIT 1', [id]);
  return rows[0] || null;
}

async function findByAdmin(adminId, { activeOnly = false } = {}) {
  const [rows] = await pool.query(
    `SELECT * FROM products
     WHERE admin_id = ? ${activeOnly ? 'AND active = 1' : ''}
     ORDER BY sort_order ASC, id ASC`,
    [adminId]
  );
  return rows;
}

async function findByIds(ids) {
  if (!ids.length) return [];
  const placeholders = ids.map(() => '?').join(',');
  const [rows] = await pool.query(
    `SELECT * FROM products WHERE id IN (${placeholders})`,
    ids
  );
  return rows;
}

async function update(id, { name, description, price, active, imageKeys }) {
  const fields = [];
  const values = [];
  if (name !== undefined) {
    fields.push('name = ?');
    values.push(name);
  }
  if (description !== undefined) {
    fields.push('description = ?');
    values.push(description || null);
  }
  if (price !== undefined) {
    fields.push('price = ?');
    values.push(roundMoney(price));
  }
  if (active !== undefined) {
    fields.push('active = ?');
    values.push(active ? 1 : 0);
  }
  if (imageKeys !== undefined) {
    fields.push('image_keys = ?');
    values.push(stringifyImageKeys(imageKeys));
  }
  if (!fields.length) return findById(id);
  values.push(id);
  await pool.query(`UPDATE products SET ${fields.join(', ')} WHERE id = ?`, values);
  return findById(id);
}

async function deleteById(id) {
  await pool.query('DELETE FROM products WHERE id = ?', [id]);
}

module.exports = {
  MAX_PRODUCT_IMAGES,
  parseImageKeys,
  stringifyImageKeys,
  serialize,
  create,
  findById,
  findByAdmin,
  findByIds,
  update,
  deleteById,
};
