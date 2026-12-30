CREATE TABLE settings (
  setting_key VARCHAR(50) NOT NULL PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Email dan alamat diisi lewat halaman Settings
INSERT INTO settings (setting_key, setting_value) VALUES
  ('store_name', 'Eastern Fifty'),
  ('support_email', ''),
  ('whatsapp_number', '62895373345010'),
  ('address', ''),
  ('low_stock_limit', '5');