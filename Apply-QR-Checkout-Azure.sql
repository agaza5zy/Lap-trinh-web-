-- Apply as SQL administrator ONLY on the existing VNHotel lab database.
SET XACT_ABORT ON;
IF DB_NAME() <> 'VNHotel_Lab_a1b2c3d4' OR OBJECT_ID('dbo.schema_migrations') IS NULL
 THROW 51000,'Wrong database or missing migration history',1;
IF NOT EXISTS(SELECT 1 FROM dbo.schema_migrations WHERE version='009_experience_transfers.sql')
 THROW 51000,'Migration 009 required',1;
BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @lockresult int;
 EXEC @lockresult=sys.sp_getapplock @Resource='VNHotel:inventory',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=10000;
 IF @lockresult<0 THROW 51000,'Unable to lock migration',1;
 IF EXISTS(SELECT 1 FROM dbo.schema_migrations WHERE version='010_booking_qr_checkout.sql')
 BEGIN
   IF NOT EXISTS(SELECT 1 FROM dbo.schema_migrations WHERE version='010_booking_qr_checkout.sql' AND digest='25c903689fcacad73cd6bf180f9c77220942cf62b8d26ce8bf27dfab6d6bd2aa')
    THROW 51000,'Migration hash mismatch',1;
   PRINT 'Already applied; no changes';
 END
 ELSE
 BEGIN
-- Classify only new web bookings and new integrated transfers. No historic data is reclassified.
ALTER TABLE dbo.bookings ADD qr_checkout BIT NOT NULL CONSTRAINT df_booking_qr_checkout DEFAULT 0;
ALTER TABLE dbo.experience_transfers ADD is_booking_payment BIT NOT NULL CONSTRAINT df_exp_booking_payment DEFAULT 0;
-- SQL Server compiles statements referencing a newly added column in a separate batch.
EXEC(N'ALTER TABLE dbo.experience_transfers ADD CONSTRAINT ck_exp_booking_payment CHECK (is_booking_payment=0 OR booking_id IS NOT NULL)');
EXEC(N'CREATE UNIQUE INDEX ix_exp_one_booking_payment ON dbo.experience_transfers(booking_id) WHERE is_booking_payment=1');
   INSERT dbo.schema_migrations(version,digest) VALUES('010_booking_qr_checkout.sql','25c903689fcacad73cd6bf180f9c77220942cf62b8d26ce8bf27dfab6d6bd2aa');
   PRINT 'SUCCESS: Booking QR migration 010 applied';
 END
 COMMIT TRANSACTION;
END TRY
BEGIN CATCH
 IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;
SELECT COUNT(*) AS TotalRooms FROM dbo.rooms;
SELECT enabled, CASE WHEN bidv_image IS NULL THEN 0 ELSE 1 END AS HasBIDV, CASE WHEN momo_image IS NULL THEN 0 ELSE 1 END AS HasMoMo FROM dbo.experience_settings WHERE id=1;
SELECT version FROM dbo.schema_migrations WHERE version='010_booking_qr_checkout.sql';
