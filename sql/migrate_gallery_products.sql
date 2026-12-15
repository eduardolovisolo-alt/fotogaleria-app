CREATE TABLE IF NOT EXISTS gallery_products (
  gallery_id INT NOT NULL,
  product_id INT NOT NULL,
  PRIMARY KEY (gallery_id, product_id),
  FOREIGN KEY (gallery_id) REFERENCES galleries(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

INSERT IGNORE INTO gallery_products (gallery_id, product_id)
SELECT g.id, p.id
FROM products p
JOIN galleries g ON g.admin_id = p.admin_id;
