ALTER TABLE dbo.bookings ADD arrival_email nvarchar(254) NULL;
CREATE TABLE dbo.arrival_challenges (
 id int IDENTITY PRIMARY KEY,
 booking_id int NOT NULL REFERENCES dbo.bookings(id),
 destination nvarchar(254) NOT NULL,
 nonce char(64) NOT NULL,
 otp_hmac char(64) NOT NULL,
 issued_by int NOT NULL REFERENCES dbo.users(id),
 created_at datetime2 NOT NULL DEFAULT sysutcdatetime(),
 expires_at datetime2 NOT NULL,
 attempts int NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),
 used_at datetime2 NULL
);
CREATE INDEX ix_arrival_booking ON dbo.arrival_challenges(booking_id,created_at DESC);
