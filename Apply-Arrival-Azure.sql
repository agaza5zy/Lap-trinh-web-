-- Execute ONCE as SQL administrator in the existing VNHotel database. No seed/reset.
SET XACT_ABORT ON;
IF DB_NAME() <> 'VNHotel_Lab_a1b2c3d4' OR OBJECT_ID('dbo.schema_migrations') IS NULL
 THROW 51000,'Wrong database or migration history missing',1;
IF NOT EXISTS(SELECT 1 FROM dbo.schema_migrations WHERE version='010_booking_qr_checkout.sql')
 THROW 51000,'QR migration 010 required',1;
BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @rc int;
 EXEC @rc=sys.sp_getapplock @Resource='VNHotel:inventory',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=10000;
 IF @rc<0 THROW 51000,'Could not lock migration',1;
 IF EXISTS(SELECT 1 FROM dbo.schema_migrations WHERE version='011_arrival_verification.sql')
 BEGIN
  IF NOT EXISTS(SELECT 1 FROM dbo.schema_migrations WHERE version='011_arrival_verification.sql' AND digest='1b107b333a222e4c88674bfd91328c26461adeb81a934337618ade10db3e983f')
   THROW 51000,'Migration hash mismatch',1;
 END
 ELSE
 BEGIN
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
  INSERT dbo.schema_migrations(version,digest) VALUES('011_arrival_verification.sql','1b107b333a222e4c88674bfd91328c26461adeb81a934337618ade10db3e983f');
 END
 IF DATABASE_PRINCIPAL_ID('vnhotel_web_api') IS NOT NULL
  EXEC(N'GRANT SELECT, INSERT, UPDATE ON dbo.arrival_challenges TO [vnhotel_web_api]');
 COMMIT TRANSACTION;
 PRINT 'SUCCESS: Arrival migration 011 applied; existing data preserved.';
END TRY
BEGIN CATCH
 IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;
SELECT version FROM dbo.schema_migrations WHERE version='011_arrival_verification.sql';
