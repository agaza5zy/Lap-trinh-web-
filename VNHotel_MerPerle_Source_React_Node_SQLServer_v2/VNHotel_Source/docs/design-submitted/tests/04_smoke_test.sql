-- Run only after schema, seed and transactions in a fresh DEV DB.
-- All changes are wrapped and rolled back. No real payment requests.
SET NOCOUNT ON;
SET XACT_ABORT OFF;
DECLARE @h bigint=(SELECT hotel_id FROM dbo.Hotels WHERE slug='merperle-dalat-demo');
IF @h IS NULL THROW 52000,'Demo hotel missing',1;
IF (SELECT COUNT(*) FROM dbo.Rooms WHERE hotel_id=@h)<>400 THROW 52001,'Expected 400 rooms',1;
IF (SELECT COUNT(*) FROM dbo.Rooms r JOIN dbo.RoomTypes t ON t.room_type_id=r.room_type_id WHERE r.hotel_id=@h AND t.is_public=1)<>380 THROW 52002,'Expected 380 public rooms',1;
IF EXISTS(SELECT 1 FROM dbo.RoomTypeInventory i JOIN dbo.RoomTypes t ON t.room_type_id=i.room_type_id WHERE t.is_public=0) THROW 52003,'Internal stock exposed',1;
IF EXISTS(SELECT 1 FROM dbo.RoomTypeRates i JOIN dbo.RoomTypes t ON t.room_type_id=i.room_type_id WHERE t.is_public=0) THROW 52004,'Internal prices exposed',1;
PRINT 'PASS: 400 physical, 380 public, staff excluded';

BEGIN TRY
 BEGIN TRAN;
 DECLARE @u bigint,@type bigint,@rate bigint,@b bigint,@now datetime2=SYSUTCDATETIME(),
  @d date=DATEADD(day,1,CONVERT(date,DATEADD(hour,7,SYSUTCDATETIME()))),@end date,@amount decimal(18,2),@req uniqueidentifier=NEWID(),@fp binary(32)=HASHBYTES('SHA2_256','test-request');
 SET @end=DATEADD(day,2,@d);
 INSERT dbo.Users(username,email,full_name,status,email_verified_at) VALUES(CONCAT('smoke-',CONVERT(varchar(36),NEWID())),CONCAT(CONVERT(varchar(36),NEWID()),'@example.invalid'),N'Test customer','ACTIVE',@now);
 SET @u=SCOPE_IDENTITY();
 SELECT @type=room_type_id FROM dbo.RoomTypes WHERE hotel_id=@h AND type_code='DOUBLE';
 SELECT @rate=rate_plan_id FROM dbo.RatePlans WHERE hotel_id=@h;
 SELECT @amount=SUM(price_per_night) FROM dbo.RoomTypeRates WHERE room_type_id=@type AND rate_plan_id=@rate AND stay_date>=@d AND stay_date<@end;
 DECLARE @q dbo.BookingRoomRequest; INSERT @q VALUES(@type,@rate,1,2,0);
 EXEC dbo.HoldBooking @u,@h,@d,@end,@q,N'Test guest',N'test@example.invalid',@req,@fp,@amount;
 SELECT @b=booking_id FROM dbo.Bookings WHERE user_id=@u AND client_request_id=@req;
 EXEC dbo.HoldBooking @u,@h,@d,@end,@q,N'Test guest',N'test@example.invalid',@req,@fp,@amount;
 IF (SELECT COUNT(*) FROM dbo.Bookings WHERE user_id=@u)<>1 THROW 52005,'Duplicate hold',1;
 IF (SELECT COUNT(*) FROM dbo.RoomTypeInventory WHERE room_type_id=@type AND stay_date>=@d AND stay_date<@end AND reserved_quantity=1)<>2 THROW 52006,'Expected 2 reserved nights',1;
 IF (SELECT COUNT(*) FROM dbo.BookingRoomNights n JOIN dbo.BookingRooms br ON br.booking_room_id=n.booking_room_id WHERE br.booking_id=@b)<>2 THROW 52007,'Night price snapshot mismatch',1;
 DECLARE @pc varchar(50)=CONCAT('mock-',CONVERT(varchar(36),NEWID())), @txn nvarchar(255)=CONVERT(varchar(36),NEWID()), @event nvarchar(255)=CONVERT(varchar(36),NEWID()), @digest binary(32)=HASHBYTES('SHA2_256','test-payment');
 EXEC dbo.CreatePaymentAttempt @b,@u,'MOCK',@pc;
 EXEC dbo.ApplyVerifiedPaymentEvent @pc,'MOCK',@event,@txn,@amount,'VND',1,@digest,1;
 EXEC dbo.ApplyVerifiedPaymentEvent @pc,'MOCK',@event,@txn,@amount,'VND',1,@digest,1;
 IF (SELECT booking_status FROM dbo.Bookings WHERE booking_id=@b)<>'CONFIRMED' THROW 52008,'Payment did not confirm',1;
 IF (SELECT COUNT(*) FROM dbo.RoomTypeInventory WHERE room_type_id=@type AND stay_date>=@d AND stay_date<@end AND sold_quantity=1 AND reserved_quantity=0)<>2 THROW 52009,'Wrong inventory transfer',1;
 PRINT 'PASS: hold, price snapshots, idempotency, verified mock and duplicate webhook';
 SET @req=NEWID(); SET @fp=HASHBYTES('SHA2_256','late-payment');
 EXEC dbo.HoldBooking @u,@h,@d,@end,@q,N'Test guest',N'test@example.invalid',@req,@fp,@amount;
 SELECT @b=booking_id FROM dbo.Bookings WHERE user_id=@u AND client_request_id=@req;
 SET @pc=CONCAT('mock-',CONVERT(varchar(36),NEWID())); SET @txn=CONVERT(varchar(36),NEWID()); SET @event=CONVERT(varchar(36),NEWID());
 EXEC dbo.CreatePaymentAttempt @b,@u,'MOCK',@pc;
 UPDATE dbo.Bookings SET hold_expires_at=DATEADD(second,-1,SYSUTCDATETIME()) WHERE booking_id=@b;
 EXEC dbo.ExpireBooking @b; EXEC dbo.ExpireBooking @b;
 EXEC dbo.ApplyVerifiedPaymentEvent @pc,'MOCK',@event,@txn,@amount,'VND',1,@digest,1;
 IF (SELECT booking_status FROM dbo.Bookings WHERE booking_id=@b)<>'EXPIRED' THROW 52010,'Expired booking resurrected',1;
 IF NOT EXISTS(SELECT 1 FROM dbo.Refunds r JOIN dbo.Payments p ON p.payment_id=r.payment_id WHERE p.booking_id=@b AND r.refund_status='REQUESTED' AND r.amount=@amount) THROW 52011,'No late refund',1;
 IF EXISTS(SELECT 1 FROM dbo.RoomTypeInventory WHERE room_type_id=@type AND stay_date>=@d AND stay_date<@end AND (reserved_quantity<>0 OR sold_quantity<>1)) THROW 52012,'Expiry released incorrectly',1;
 PRINT 'PASS: expiry is idempotent, late payment queues refund';
 ROLLBACK;
 PRINT 'PASS: test rolled back';
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK;
 THROW;
END CATCH;
