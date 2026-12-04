const pool = require('../config/db');

const DEFAULTS = {
  text: 'Punto Directo Media',
  pattern: 'diagonal',
  texture: 'strong',
  design: 'text',
  logo_key: null,
  logo_png: null,
};

function blobToBuffer(value) {
  if (!value) return null;
  if (Buffer.isBuffer(value)) return value.length ? value : null;
  if (value instanceof Uint8Array) return value.byteLength ? Buffer.from(value) : null;
  return null;
}

async function findByAdmin(adminId) {
  const [rows] = await pool.query(
    'SELECT * FROM watermark_settings WHERE admin_id = ? LIMIT 1',
    [adminId]
  );
  const row = rows[0] || { admin_id: adminId, ...DEFAULTS };
  row.logo_png = blobToBuffer(row.logo_png);
  return row;
}

async function upsert(adminId, { text, pattern, texture, design, logoKey, logoPng, clearLogo }) {
  const current = await findByAdmin(adminId);
  const nextKey = clearLogo ? null : (logoPng ? logoKey : current.logo_key);
  const nextPng = clearLogo ? null : (logoPng || current.logo_png || null);

  try {
    await pool.query(
      `INSERT INTO watermark_settings (admin_id, text, pattern, texture, design, logo_key, logo_png)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         text = VALUES(text),
         pattern = VALUES(pattern),
         texture = VALUES(texture),
         design = VALUES(design),
         logo_key = VALUES(logo_key),
         logo_png = VALUES(logo_png)`,
      [adminId, text, pattern, texture, design, nextKey, nextPng]
    );
  } catch (err) {
    if (err.code !== 'ER_BAD_FIELD_ERROR' && err.errno !== 1054) throw err;
    await pool.query(
      `INSERT INTO watermark_settings (admin_id, text, pattern, texture, design, logo_key)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         text = VALUES(text),
         pattern = VALUES(pattern),
         texture = VALUES(texture),
         design = VALUES(design),
         logo_key = VALUES(logo_key)`,
      [adminId, text, pattern, texture, design, nextKey]
    );
  }
  return findByAdmin(adminId);
}

module.exports = { findByAdmin, upsert, DEFAULTS, blobToBuffer };
