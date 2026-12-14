ALTER TABLE users
  MODIFY COLUMN password_hash VARCHAR(255) NULL,
  ADD COLUMN google_id VARCHAR(64) NULL AFTER password_hash,
  ADD UNIQUE KEY uq_users_google (google_id);