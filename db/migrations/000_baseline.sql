-- Skema dasar: keadaan database di akhir tahap 6 (sebelum stok per ukuran).
-- Migrasi 001 dan seterusnya dijalankan di atasnya. Jangan diedit setelah dipakai.
-- IF NOT EXISTS dan INSERT IGNORE membuat file ini aman kalau terjalankan di
-- database yang sudah terisi.

CREATE TABLE IF NOT EXISTS categories (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(100) NOT NULL,
  description TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_categories_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS products (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_id INT UNSIGNED NOT NULL,
  name VARCHAR(150) NOT NULL,
  slug VARCHAR(150) NOT NULL,
  variant VARCHAR(100) NOT NULL DEFAULT '',
  badge VARCHAR(30) DEFAULT NULL,
  description TEXT,
  material TEXT,
  price INT UNSIGNED NOT NULL,
  image_url VARCHAR(255) DEFAULT NULL,
  colors JSON NOT NULL COMMENT 'Warna penyusun satu varian (untuk swatch), bukan pilihan warna terpisah',
  sizes JSON NOT NULL,
  stock INT UNSIGNED NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_products_slug (slug),
  KEY fk_products_category (category_id),
  CONSTRAINT fk_products_category FOREIGN KEY (category_id)
    REFERENCES categories (id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(20) DEFAULT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('customer','admin') NOT NULL DEFAULT 'customer',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS discount_codes (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(50) NOT NULL,
  percent TINYINT UNSIGNED NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  expires_at DATETIME DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_discount_code (code),
  CONSTRAINT chk_discount_percent CHECK (percent BETWEEN 1 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS orders (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_number VARCHAR(30) NOT NULL,
  user_id INT UNSIGNED DEFAULT NULL,
  status ENUM('pending_payment','paid','processing','shipped','completed','cancelled') NOT NULL DEFAULT 'pending_payment',
  customer_name VARCHAR(100) NOT NULL,
  customer_email VARCHAR(255) NOT NULL,
  customer_phone VARCHAR(20) NOT NULL,
  ship_street VARCHAR(255) NOT NULL,
  ship_district VARCHAR(100) DEFAULT NULL,
  ship_city VARCHAR(100) NOT NULL,
  ship_province VARCHAR(100) NOT NULL,
  ship_postal CHAR(5) NOT NULL,
  note VARCHAR(500) DEFAULT NULL,
  delivery_method ENUM('regular','express') NOT NULL,
  payment_method ENUM('jago','gopay','qris') NOT NULL,
  discount_code VARCHAR(50) DEFAULT NULL,
  subtotal INT UNSIGNED NOT NULL,
  discount_amount INT UNSIGNED NOT NULL DEFAULT 0,
  shipping_fee INT UNSIGNED NOT NULL DEFAULT 0,
  total INT UNSIGNED NOT NULL,
  courier VARCHAR(50) DEFAULT NULL,
  tracking_number VARCHAR(100) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_orders_number (order_number),
  KEY idx_orders_email (customer_email),
  KEY idx_orders_user (user_id),
  CONSTRAINT fk_orders_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS order_items (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id INT UNSIGNED NOT NULL,
  product_id INT UNSIGNED DEFAULT NULL,
  product_name VARCHAR(150) NOT NULL,
  image_url VARCHAR(255) DEFAULT NULL,
  size VARCHAR(10) NOT NULL DEFAULT '-',
  color VARCHAR(100) NOT NULL,
  qty TINYINT UNSIGNED NOT NULL,
  unit_price INT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  KEY idx_items_order (order_id),
  KEY fk_items_product (product_id),
  CONSTRAINT fk_items_order FOREIGN KEY (order_id)
    REFERENCES orders (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_items_product FOREIGN KEY (product_id)
    REFERENCES products (id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT chk_items_qty CHECK (qty BETWEEN 1 AND 10)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS order_status_history (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id INT UNSIGNED NOT NULL,
  status ENUM('pending_payment','paid','processing','shipped','completed','cancelled') NOT NULL,
  changed_by INT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_history_order (order_id),
  KEY fk_history_user (changed_by),
  CONSTRAINT fk_history_order FOREIGN KEY (order_id)
    REFERENCES orders (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_history_user FOREIGN KEY (changed_by)
    REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS addresses (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  name VARCHAR(100) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  street VARCHAR(255) NOT NULL,
  district VARCHAR(100) DEFAULT NULL,
  district_id VARCHAR(8) DEFAULT NULL,
  city VARCHAR(100) NOT NULL,
  province VARCHAR(100) NOT NULL,
  postal CHAR(5) NOT NULL,
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_addresses_user (user_id),
  CONSTRAINT fk_addresses_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS cart_items (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  product_id INT UNSIGNED NOT NULL,
  size VARCHAR(10) NOT NULL DEFAULT '-',
  qty TINYINT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_cart_line (user_id, product_id, size),
  KEY fk_cart_product (product_id),
  CONSTRAINT fk_cart_product FOREIGN KEY (product_id)
    REFERENCES products (id) ON DELETE CASCADE,
  CONSTRAINT fk_cart_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- Data awal ----------

INSERT IGNORE INTO discount_codes (code, percent) VALUES
  ('EASTERN10', 10),
  ('EASTERN20', 20);

INSERT IGNORE INTO categories (name, slug, description) VALUES
  ('Jerseys', 'jerseys', 'Classic collar cut inspired by retro terrace wear. Sharp enough for the streets, comfortable for long matchday rides.'),
  ('Jackets', 'jackets', 'Built to handle cold night rides from the eastern border to the stadium. Durable outer shell with subtle 1950 details.'),
  ('T-Shirts', 't-shirts', 'Crafted from heavyweight cotton for daily wear. Clean terrace silhouette carrying the pride of the East.'),
  ('Pants', 'pants', 'Relaxed track cut made for the walk to the stadium and everything after the final whistle. Easy to wear, hard to outgrow.'),
  ('Hoodies', 'hoodies', 'Heavyweight fleece for chilly matchday mornings. A quiet silhouette with the weight of the 1950 legacy.'),
  ('Shorts', 'shorts', 'Lightweight and made to move, from training days to warm evenings on the terrace. No loud logos, just pure pride.'),
  ('Accessories', 'accessories', 'The finishing touch for every matchday. Small details stitched with the spirit of the East.');

INSERT IGNORE INTO products
  (category_id, name, slug, variant, badge, description, material, price, image_url, colors, sizes, stock)
VALUES
  ((SELECT id FROM categories WHERE slug = 'jerseys'),
   'Terrace Stripe Jersey', 'terrace-stripe-jersey', 'Black / Ecru', 'Bestseller', NULL,
   '100% polyester jersey with tonal stripe knit. Contrast ecru collar and cuffs. Machine wash cold.',
   420000, '/assets/products/Jersey.png', '["#111111", "#ece8dc"]', '["S", "M", "L", "XL"]', 10),

  ((SELECT id FROM categories WHERE slug = 'jackets'),
   'Away Days Track Jacket', 'away-days-track-jacket', 'Grey / Slate Blue', 'New', NULL,
   'Gingham-check ripstop nylon body with slate blue panels. Mesh lining. Wash cold, hang dry.',
   600000, '/assets/products/TrackJacket.png', '["#c4c8ca", "#7f9aa6"]', '["S", "M", "L", "XL"]', 10),

  ((SELECT id FROM categories WHERE slug = 't-shirts'),
   'Club Heavyweight Tee', 'club-heavyweight-tee', 'Black / Red', 'New', NULL,
   '100% heavyweight cotton, 240 gsm, with a screen-printed chest graphic. Wash inside out, cold.',
   250000, '/assets/products/Tee.png', '["#111111", "#c8102e"]', '["S", "M", "L", "XL"]', 10),

  ((SELECT id FROM categories WHERE slug = 'pants'),
   '90-Minute Track Pant', '90-minute-track-pant', 'Grey / Slate Blue', NULL, NULL,
   'Gingham-check nylon with slate blue side panels and elasticated cuffs. Machine wash cold.',
   480000, '/assets/products/TrackPant.png', '["#c4c8ca", "#7f9aa6"]', '["S", "M", "L", "XL"]', 10),

  ((SELECT id FROM categories WHERE slug = 'hoodies'),
   'Stadium Heavyweight Hoodie', 'stadium-heavyweight-hoodie', 'Charcoal / White', 'New', NULL,
   '80% cotton, 20% polyester brushed fleece, 400 gsm, with a screen-printed box logo. Wash inside out.',
   520000, '/assets/products/Hoodie.png', '["#4a4a4e", "#ffffff"]', '["S", "M", "L", "XL"]', 10),

  ((SELECT id FROM categories WHERE slug = 't-shirts'),
   'Terrace Long Sleeve', 'terrace-long-sleeve', 'White / Blue', NULL, NULL,
   '100% combed cotton jersey with a front print and sleeve graphics. Machine wash cold.',
   320000, '/assets/products/LongSleeve.png', '["#ffffff", "#1f5fa8"]', '["S", "M", "L", "XL"]', 10),

  ((SELECT id FROM categories WHERE slug = 'shorts'),
   'Training Football Shorts', 'training-football-shorts', 'Navy / Red', NULL, NULL,
   '100% recycled polyester with a tonal jacquard pattern and elastic waistband. Machine wash cold.',
   290000, '/assets/products/Shorts.png', '["#14213d", "#d7261e"]', '["S", "M", "L", "XL"]', 10),

  ((SELECT id FROM categories WHERE slug = 'jackets'),
   'Matchday Windbreaker', 'matchday-windbreaker', 'Navy / Red', 'New', NULL,
   'Lightweight water-resistant nylon shell with contrast side panels and printed lining. Wash cold, do not tumble dry.',
   560000, '/assets/products/Windbreaker.png', '["#14213d", "#d7261e"]', '["S", "M", "L", "XL"]', 10),

  ((SELECT id FROM categories WHERE slug = 'jerseys'),
   'Matchday Away Jersey', 'matchday-away-jersey', 'Red / Navy', NULL, NULL,
   '100% recycled polyester jacquard with a rib-knit collar and cuffs. Moisture-wicking. Machine wash cold, do not iron the crest.',
   450000, '/assets/products/Tshirt.png', '["#d7261e", "#14213d"]', '["S", "M", "L", "XL"]', 10),

  ((SELECT id FROM categories WHERE slug = 'accessories'),
   'Club Crest Cap', 'club-crest-cap', 'Navy / White', NULL, NULL,
   '100% cotton twill, 6-panel, with an embroidered crest and adjustable strap. Spot clean only.',
   220000, '/assets/products/Cap.png', '["#14213d", "#ffffff"]', '[]', 10),

  ((SELECT id FROM categories WHERE slug = 'accessories'),
   'Matchday Supporters Scarf', 'matchday-supporters-scarf', 'Red / White', NULL, NULL,
   'Striped acrylic knit with woven crest patches and fringed ends. Hand wash cold, dry flat.',
   200000, '/assets/products/Scarf.png', '["#c8102e", "#ffffff"]', '[]', 10),

  ((SELECT id FROM categories WHERE slug = 'accessories'),
   'Touchline Socks', 'touchline-socks', 'Navy / Red / Blue', NULL, NULL,
   '80% cotton, 15% polyester, 5% elastane with ribbed cuffs. Machine wash cold.',
   120000, '/assets/products/Socks.png', '["#14213d", "#d7261e", "#1f5fa8"]', '[]', 10);