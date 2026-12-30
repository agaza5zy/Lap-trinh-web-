CREATE TABLE users(id INT IDENTITY PRIMARY KEY, username NVARCHAR(30) NULL,
 email NVARCHAR(254) NOT NULL, password_hash NVARCHAR(255) NULL, full_name NVARCHAR(100) NOT NULL,
 phone VARCHAR(20) NULL, birth_date DATE NULL, email_verified_at DATETIME2 NULL,
 status VARCHAR(10) NOT NULL DEFAULT 'ACTIVE' CHECK(status IN('ACTIVE','LOCKED')),
 created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME());
CREATE UNIQUE INDEX ux_users_email ON users(email);
CREATE UNIQUE INDEX ux_users_username ON users(username) WHERE username IS NOT NULL;
CREATE TABLE user_roles(user_id INT NOT NULL REFERENCES users(id),
 role VARCHAR(20) NOT NULL CHECK(role IN('CUSTOMER','RECEPTIONIST','HOUSEKEEPING','ADMIN')),
 PRIMARY KEY(user_id,role));
CREATE TABLE oauth_identities(id INT IDENTITY PRIMARY KEY, user_id INT NOT NULL REFERENCES users(id),
 provider VARCHAR(10) NOT NULL, provider_subject NVARCHAR(255) NOT NULL,
 UNIQUE(provider,provider_subject));
CREATE TABLE sessions(id INT IDENTITY PRIMARY KEY, user_id INT NOT NULL REFERENCES users(id),
 token_hash CHAR(64) NOT NULL UNIQUE, expires_at DATETIME2 NOT NULL,
 last_seen_at DATETIME2 NOT NULL, revoked_at DATETIME2 NULL);
CREATE TABLE auth_challenges(id INT IDENTITY PRIMARY KEY, user_id INT NOT NULL REFERENCES users(id),
 purpose VARCHAR(20) NOT NULL, otp_hmac CHAR(64) NOT NULL, expires_at DATETIME2 NOT NULL,
 attempts INT NOT NULL DEFAULT 0, used_at DATETIME2 NULL,
 created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME());
CREATE TABLE consents(id INT IDENTITY PRIMARY KEY, user_id INT NOT NULL REFERENCES users(id),
 consent_type VARCHAR(30) NOT NULL, policy_version VARCHAR(20) NOT NULL,
 accepted_at DATETIME2 NOT NULL, withdrawn_at DATETIME2 NULL);
CREATE TABLE room_types(id INT IDENTITY PRIMARY KEY, code VARCHAR(20) NOT NULL UNIQUE,
 name NVARCHAR(100) NOT NULL, capacity INT NOT NULL CHECK(capacity>0),
 base_price DECIMAL(19,0) NOT NULL CHECK(base_price>=0), description NVARCHAR(2000) NULL,
 amenities NVARCHAR(2000) NULL CHECK(amenities IS NULL OR ISJSON(amenities)=1),
 is_sellable BIT NOT NULL, is_active BIT NOT NULL DEFAULT 1);
CREATE TABLE room_images(id INT IDENTITY PRIMARY KEY, room_type_id INT NOT NULL REFERENCES room_types(id),
 url NVARCHAR(500) NOT NULL, alt NVARCHAR(200) NOT NULL, sort_order INT NOT NULL DEFAULT 0);
CREATE TABLE rooms(id INT IDENTITY PRIMARY KEY, room_type_id INT NOT NULL REFERENCES room_types(id),
 room_number VARCHAR(10) NOT NULL UNIQUE, floor INT NOT NULL,
 operational_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
 housekeeping_status VARCHAR(10) NOT NULL DEFAULT 'CLEAN'
  CHECK(housekeeping_status IN('CLEAN','DIRTY','CLEANING','INSPECTED')), row_ver ROWVERSION);
CREATE TABLE room_blocks(id INT IDENTITY PRIMARY KEY, room_id INT NOT NULL REFERENCES rooms(id),
 start_date DATE NOT NULL, end_date DATE NOT NULL, reason NVARCHAR(300) NOT NULL,
 status VARCHAR(10) NOT NULL DEFAULT 'ACTIVE', created_by INT NOT NULL REFERENCES users(id),
 CHECK(end_date>start_date));
CREATE TABLE price_rules(id INT IDENTITY PRIMARY KEY, room_type_id INT NOT NULL REFERENCES room_types(id),
 start_date DATE NOT NULL, end_date DATE NOT NULL, kind VARCHAR(10) NOT NULL CHECK(kind IN('HOLIDAY','WEEKEND')),
 price DECIMAL(19,0) NOT NULL CHECK(price>=0), is_active BIT NOT NULL DEFAULT 1, CHECK(end_date>=start_date));
CREATE TABLE bookings(id INT IDENTITY PRIMARY KEY, code VARCHAR(16) NOT NULL UNIQUE,
 user_id INT NULL REFERENCES users(id), guest_name NVARCHAR(100) NOT NULL, guest_phone VARCHAR(20) NOT NULL,
 guest_email NVARCHAR(254) NULL, note NVARCHAR(500) NULL,
 source VARCHAR(10) NOT NULL CHECK(source IN('WEB','STAFF')), check_in DATE NOT NULL, check_out DATE NOT NULL,
 guest_count INT NOT NULL CHECK(guest_count>0),
 status VARCHAR(20) NOT NULL CHECK(status IN('PENDING_PAYMENT','CONFIRMED','CHECKED_IN',
  'COMPLETED','CANCELLED','EXPIRED','NO_SHOW')),
 expires_at DATETIME2 NULL, subtotal DECIMAL(19,0) NOT NULL, discount DECIMAL(19,0) NOT NULL DEFAULT 0,
 total DECIMAL(19,0) NOT NULL CHECK(total>=0), policy_snapshot NVARCHAR(MAX) NOT NULL,
 idempotency_key VARCHAR(64) NOT NULL, created_by INT NOT NULL REFERENCES users(id),
 created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(), row_ver ROWVERSION,
 CHECK(check_out>check_in), UNIQUE(created_by,idempotency_key));
CREATE INDEX ix_bookings_expiry ON bookings(status,expires_at);
CREATE INDEX ix_bookings_user ON bookings(user_id,created_at);
CREATE TABLE booking_items(id INT IDENTITY PRIMARY KEY, booking_id INT NOT NULL REFERENCES bookings(id),
 room_id INT NOT NULL REFERENCES rooms(id), room_type_id INT NOT NULL REFERENCES room_types(id));
CREATE TABLE booking_nightly_rates(booking_item_id INT NOT NULL REFERENCES booking_items(id),
 stay_date DATE NOT NULL, unit_price DECIMAL(19,0) NOT NULL, PRIMARY KEY(booking_item_id,stay_date));
-- Khoa chong trung: moi phong chi co 1 don moi dem
CREATE TABLE room_nights(room_id INT NOT NULL REFERENCES rooms(id), stay_date DATE NOT NULL,
 booking_item_id INT NOT NULL REFERENCES booking_items(id), PRIMARY KEY(room_id,stay_date));
CREATE TABLE booking_status_history(id INT IDENTITY PRIMARY KEY, booking_id INT NOT NULL REFERENCES bookings(id),
 from_status VARCHAR(20) NULL, to_status VARCHAR(20) NOT NULL, actor_id INT NULL REFERENCES users(id),
 reason NVARCHAR(300) NULL, changed_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME());
CREATE TABLE payments(id INT IDENTITY PRIMARY KEY, booking_id INT NOT NULL REFERENCES bookings(id),
 provider VARCHAR(10) NOT NULL, amount DECIMAL(19,0) NOT NULL CHECK(amount>0),
 provider_ref VARCHAR(64) NOT NULL, idempotency_key VARCHAR(64) NOT NULL,
 status VARCHAR(10) NOT NULL CHECK(status IN('CREATED','PENDING','SUCCEEDED','FAILED','EXPIRED')),
 paid_at DATETIME2 NULL, created_by INT NULL REFERENCES users(id),
 created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
 UNIQUE(provider,provider_ref), UNIQUE(booking_id,idempotency_key));
CREATE TABLE payment_events(id INT IDENTITY PRIMARY KEY, provider VARCHAR(10) NOT NULL,
 event_key VARCHAR(128) NOT NULL, payment_id INT NULL REFERENCES payments(id),
 payload NVARCHAR(MAX) NOT NULL, received_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
 processing_status VARCHAR(20) NOT NULL, UNIQUE(provider,event_key));
CREATE TABLE refunds(id INT IDENTITY PRIMARY KEY, payment_id INT NOT NULL REFERENCES payments(id),
 amount DECIMAL(19,0) NOT NULL CHECK(amount>0), reason NVARCHAR(300) NOT NULL,
 status VARCHAR(12) NOT NULL CHECK(status IN('REQUESTED','APPROVED','REJECTED','PROCESSING','SUCCEEDED','FAILED')),
 requested_by INT NULL REFERENCES users(id), approved_by INT NULL REFERENCES users(id),
 provider_ref VARCHAR(64) NULL, idempotency_key VARCHAR(64) NOT NULL UNIQUE, refunded_at DATETIME2 NULL);
CREATE TABLE services(id INT IDENTITY PRIMARY KEY, name NVARCHAR(100) NOT NULL,
 price DECIMAL(19,0) NOT NULL CHECK(price>=0), is_active BIT NOT NULL DEFAULT 1);
CREATE TABLE booking_services(id INT IDENTITY PRIMARY KEY, booking_id INT NOT NULL REFERENCES bookings(id),
 service_id INT NOT NULL REFERENCES services(id), quantity INT NOT NULL CHECK(quantity>0),
 unit_price DECIMAL(19,0) NOT NULL, created_by INT NOT NULL REFERENCES users(id));
CREATE TABLE notifications_outbox(id INT IDENTITY PRIMARY KEY, template VARCHAR(40) NOT NULL,
 recipient NVARCHAR(254) NOT NULL, payload NVARCHAR(MAX) NOT NULL, dedup_key VARCHAR(128) NOT NULL UNIQUE,
 status VARCHAR(10) NOT NULL DEFAULT 'PENDING', attempts INT NOT NULL DEFAULT 0, next_retry_at DATETIME2 NULL);
CREATE TABLE hotel_settings(setting_key VARCHAR(60) PRIMARY KEY, value NVARCHAR(MAX) NOT NULL,
 version INT NOT NULL DEFAULT 1, updated_by INT NULL REFERENCES users(id));
CREATE TABLE audit_logs(id BIGINT IDENTITY PRIMARY KEY, actor_id INT NULL, action VARCHAR(60) NOT NULL,
 target_type VARCHAR(40) NULL, target_id VARCHAR(40) NULL, result VARCHAR(10) NOT NULL,
 correlation_id VARCHAR(40) NOT NULL, metadata NVARCHAR(MAX) NULL,
 created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME());
