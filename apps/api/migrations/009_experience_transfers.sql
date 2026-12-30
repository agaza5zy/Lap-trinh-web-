-- Optional, manually reconciled student exercise. Never counted in simulated room revenue.
CREATE TABLE experience_settings(
 id INT PRIMARY KEY CHECK(id=1), enabled BIT NOT NULL DEFAULT 0,
 bidv_image NVARCHAR(MAX), bidv_mime VARCHAR(20),
 momo_image NVARCHAR(MAX), momo_mime VARCHAR(20)
);
INSERT experience_settings(id,enabled) VALUES(1,0);
CREATE TABLE experience_transfers(
 id INT IDENTITY PRIMARY KEY,
 code VARCHAR(20) NOT NULL UNIQUE,
 access_hash CHAR(64) NOT NULL UNIQUE,
 booking_id INT NULL REFERENCES bookings(id),
 method VARCHAR(8) NOT NULL CHECK(method IN ('BIDV','MOMO')),
 amount INT NOT NULL DEFAULT 5000 CHECK(amount=5000),
 status VARCHAR(12) NOT NULL DEFAULT 'CREATED' CHECK(status IN ('CREATED','REPORTED','RECEIVED','REFUNDED','REJECTED')),
 created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
 reported_at DATETIME2 NULL,
 received_at DATETIME2 NULL, received_by INT NULL REFERENCES users(id),
 receipt_ref VARCHAR(100) NULL,
 refunded_at DATETIME2 NULL, refunded_by INT NULL REFERENCES users(id),
 refund_ref VARCHAR(100) NULL,
 rejection_reason NVARCHAR(300) NULL
);
CREATE UNIQUE INDEX ix_exp_receipt ON experience_transfers(method,receipt_ref) WHERE receipt_ref IS NOT NULL;
CREATE UNIQUE INDEX ix_exp_refund ON experience_transfers(method,refund_ref) WHERE refund_ref IS NOT NULL;
