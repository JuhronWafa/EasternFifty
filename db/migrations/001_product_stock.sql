CREATE TABLE IF NOT EXISTS product_stock (
  product_id INT UNSIGNED NOT NULL,
  size VARCHAR(10) NOT NULL DEFAULT '-',
  stock INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (product_id, size),
  CONSTRAINT fk_stock_product FOREIGN KEY (product_id)
    REFERENCES products(id) ON DELETE CASCADE
);

-- Produk berukuran: tiap ukuran diisi stok lama produknya
INSERT IGNORE INTO product_stock (product_id, size, stock)
SELECT p.id, jt.size, p.stock
FROM products p,
     JSON_TABLE(p.sizes, '$[*]' COLUMNS (size VARCHAR(10) PATH '$')) jt
WHERE JSON_LENGTH(p.sizes) > 0;

-- Produk tanpa ukuran
INSERT IGNORE INTO product_stock (product_id, size, stock)
SELECT p.id, '-', p.stock FROM products p WHERE JSON_LENGTH(p.sizes) = 0;