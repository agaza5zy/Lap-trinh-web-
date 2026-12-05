-- Upgrade an existing VNHotel database (TiDB/MySQL). BACK UP FIRST.
-- Apply once. Existing users and their bookings stay in place.
-- Do not run database/schema.sql on an existing database.
USE hotel_booking;

ALTER TABLE users
  MODIFY COLUMN email VARCHAR(150) NULL;

ALTER TABLE users
  ADD COLUMN username VARCHAR(40) NULL AFTER full_name;

-- Keep legacy email users able to sign in using their email;
-- optionally display generated non-conflicting username on their profile.
UPDATE users SET username = CONCAT('member_', user_id)
WHERE username IS NULL AND auth_provider = 'local';

ALTER TABLE users
  ADD UNIQUE KEY uq_users_username (username);

CREATE TABLE IF NOT EXISTS oauth_identities (
  identity_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  provider ENUM('google','apple') NOT NULL,
  provider_subject VARCHAR(255) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (identity_id),
  UNIQUE KEY uq_oauth_provider_subject (provider, provider_subject),
  UNIQUE KEY uq_oauth_user_provider (user_id, provider),
  CONSTRAINT fk_oauth_identities_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Preserve social sign-ins created by earlier VNHotel versions.
INSERT IGNORE INTO oauth_identities (user_id, provider, provider_subject)
SELECT user_id, auth_provider, provider_subject
FROM users WHERE auth_provider IN ('google','apple') AND provider_subject IS NOT NULL;
