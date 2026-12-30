export const ready =
  "IF NOT EXISTS(SELECT 1 FROM dbo.schema_migrations WHERE version='010_booking_qr_checkout.sql') THROW 51000,'QR migration required',1; select top 1 b.qr_checkout,t.is_booking_payment from dbo.bookings b left join dbo.experience_transfers t on t.booking_id=b.id"
