-- Classify only new web bookings and new integrated transfers. No historic data is reclassified.
ALTER TABLE dbo.bookings ADD qr_checkout BIT NOT NULL CONSTRAINT df_booking_qr_checkout DEFAULT 0;
ALTER TABLE dbo.experience_transfers ADD is_booking_payment BIT NOT NULL CONSTRAINT df_exp_booking_payment DEFAULT 0;
-- SQL Server compiles statements referencing a newly added column in a separate batch.
EXEC(N'ALTER TABLE dbo.experience_transfers ADD CONSTRAINT ck_exp_booking_payment CHECK (is_booking_payment=0 OR booking_id IS NOT NULL)');
EXEC(N'CREATE UNIQUE INDEX ix_exp_one_booking_payment ON dbo.experience_transfers(booking_id) WHERE is_booking_payment=1');
