-- Critical SQL transactions. The Express service enforces auth, validates request bodies
-- and provider cryptographic signatures before invoking these procedures.
-- Never grant application clients direct access to these procedures or tables.
GO
CREATE TYPE dbo.BookingRoomRequest AS TABLE (
 room_type_id bigint NOT NULL, rate_plan_id bigint NOT NULL,
 quantity int NOT NULL CHECK(quantity>0),
 adults int NOT NULL CHECK(adults>0), children int NOT NULL CHECK(children>=0),
 PRIMARY KEY(room_type_id,rate_plan_id)
);
GO
CREATE OR ALTER PROCEDURE dbo.HoldBooking
 @user_id bigint, @hotel_id bigint, @checkin date, @checkout date,
 @rooms dbo.BookingRoomRequest READONLY,
 @guest_name nvarchar(160), @guest_email nvarchar(254),
 @request_id uniqueidentifier, @fingerprint binary(32),
 @expected_total decimal(18,2), @special_request nvarchar(1000)=NULL
AS
BEGIN
 SET NOCOUNT ON; SET XACT_ABORT ON;
 BEGIN TRY
  BEGIN TRAN;
  DECLARE @booking bigint, @stored binary(32), @now datetime2=SYSUTCDATETIME();
  SELECT @booking=booking_id,@stored=request_fingerprint FROM dbo.Bookings WITH(UPDLOCK,HOLDLOCK)
  WHERE user_id=@user_id AND client_request_id=@request_id;
  IF @booking IS NOT NULL
  BEGIN
   IF @stored<>@fingerprint THROW 51001,'Idempotency key conflict',1;
   COMMIT;
   SELECT booking_id,booking_code,booking_status,hold_expires_at,total_amount FROM dbo.Bookings WHERE booking_id=@booking;
   RETURN;
  END;
  IF @checkin<CONVERT(date,DATEADD(hour,7,@now)) OR @checkout<=@checkin OR DATEDIFF(day,@checkin,@checkout)>30
   THROW 51002,'Invalid stay dates',1;
  IF NOT EXISTS (SELECT 1 FROM dbo.Users WITH(HOLDLOCK) WHERE user_id=@user_id AND status='ACTIVE' AND email_verified_at IS NOT NULL)
   THROW 51003,'Account not active or verified',1;
  IF NOT EXISTS (SELECT 1 FROM dbo.Hotels WITH(HOLDLOCK) WHERE hotel_id=@hotel_id AND status='ACTIVE')
   THROW 51004,'Hotel unavailable',1;
  IF NOT EXISTS(SELECT 1 FROM @rooms) OR (SELECT SUM(quantity) FROM @rooms)>10 OR NULLIF(LTRIM(RTRIM(@guest_name)),N'') IS NULL
   THROW 51005,'Invalid booking items or guest',1;
  IF EXISTS (
   SELECT 1 FROM @rooms q LEFT JOIN dbo.RoomTypes t WITH(HOLDLOCK)
    ON t.room_type_id=q.room_type_id AND t.hotel_id=@hotel_id AND t.is_public=1 AND t.status='ACTIVE'
   LEFT JOIN dbo.RatePlans p WITH(HOLDLOCK) ON p.rate_plan_id=q.rate_plan_id AND p.hotel_id=@hotel_id AND p.is_active=1
   WHERE t.room_type_id IS NULL OR p.rate_plan_id IS NULL OR q.adults>q.quantity*t.max_adults OR q.children>q.quantity*t.max_children
  ) THROW 51006,'Room/rate invalid or occupancy exceeded',1;
  DECLARE @dates TABLE(d date PRIMARY KEY);
  ;WITH nights AS(SELECT @checkin d UNION ALL SELECT DATEADD(day,1,d) FROM nights WHERE DATEADD(day,1,d)<@checkout)
  INSERT @dates SELECT d FROM nights OPTION(MAXRECURSION 30);
  DECLARE @prices TABLE(room_type_id bigint, rate_plan_id bigint, d date, price decimal(18,2), quantity int, PRIMARY KEY(room_type_id,rate_plan_id,d));
  INSERT @prices SELECT q.room_type_id,q.rate_plan_id,d.d,r.price_per_night,q.quantity
  FROM @rooms q CROSS JOIN @dates d JOIN dbo.RoomTypeRates r WITH(HOLDLOCK)
    ON r.room_type_id=q.room_type_id AND r.rate_plan_id=q.rate_plan_id AND r.stay_date=d.d AND r.hotel_id=@hotel_id;
  IF (SELECT COUNT(*) FROM @prices)<>(SELECT COUNT(*) FROM @rooms)*DATEDIFF(day,@checkin,@checkout) THROW 51007,'Missing daily rate',1;
  DECLARE @total decimal(18,2)=(SELECT SUM(price*quantity) FROM @prices);
  IF @expected_total IS NULL OR @total<>@expected_total THROW 51008,'Price changed; requote',1;
  DECLARE @need TABLE(room_type_id bigint,d date,qty int,PRIMARY KEY(room_type_id,d));
  INSERT @need SELECT q.room_type_id,d.d,SUM(q.quantity) FROM @rooms q CROSS JOIN @dates d GROUP BY q.room_type_id,d.d;
  -- Atomic conditional update; any missing/insufficient night causes full rollback.
  UPDATE i WITH(UPDLOCK,HOLDLOCK) SET reserved_quantity=i.reserved_quantity+n.qty,updated_at=SYSUTCDATETIME()
  FROM dbo.RoomTypeInventory i JOIN @need n ON i.room_type_id=n.room_type_id AND i.stay_date=n.d
  WHERE i.total_quantity-i.reserved_quantity-i.sold_quantity-i.blocked_quantity>=n.qty;
  IF @@ROWCOUNT<>(SELECT COUNT(*) FROM @need) THROW 51009,'Insufficient inventory',1;
  SET @now=SYSUTCDATETIME();
  INSERT dbo.Bookings(booking_code,hotel_id,user_id,checkin_date,checkout_date,guest_count,subtotal,
     booking_status,hold_expires_at,special_request,client_request_id,request_fingerprint)
  VALUES('VN-'+REPLACE(CONVERT(varchar(36),NEWID()),'-',''),@hotel_id,@user_id,@checkin,@checkout,
    (SELECT SUM(adults+children) FROM @rooms),@total,'PENDING_PAYMENT',DATEADD(minute,15,@now),
    @special_request,@request_id,@fingerprint);
  SET @booking=SCOPE_IDENTITY();
  INSERT dbo.BookingRooms(hotel_id,booking_id,room_type_id,rate_plan_id,quantity,adults,children,policy_snapshot,free_cancel_hours_snapshot,late_refund_percent_snapshot)
  SELECT @hotel_id,@booking,q.room_type_id,q.rate_plan_id,q.quantity,q.adults,q.children,c.policy_text,c.free_cancel_hours,c.late_refund_percent
  FROM @rooms q JOIN dbo.RatePlans p ON p.rate_plan_id=q.rate_plan_id
  JOIN dbo.CancellationPolicies c WITH(HOLDLOCK) ON c.policy_id=p.policy_id;
  INSERT dbo.BookingRoomNights SELECT b.booking_room_id,p.d,p.price
  FROM dbo.BookingRooms b JOIN @prices p ON p.room_type_id=b.room_type_id AND p.rate_plan_id=b.rate_plan_id WHERE b.booking_id=@booking;
  INSERT dbo.BookingGuests(booking_id,full_name,contact_email,is_primary) VALUES(@booking,@guest_name,@guest_email,1);
  INSERT dbo.BookingStatusHistory(booking_id,new_status,changed_by,reason) VALUES(@booking,'PENDING_PAYMENT',@user_id,N'Giữ chỗ 15 phút');
  COMMIT;
  SELECT booking_id,booking_code,booking_status,hold_expires_at,total_amount FROM dbo.Bookings WHERE booking_id=@booking;
 END TRY
 BEGIN CATCH IF XACT_STATE()<>0 ROLLBACK; THROW; END CATCH;
END;
GO
-- Internal helper: only call within transaction after acquiring booking lock.
-- Mode S: convert reserved to sold; mode R: release reserved; mode C: release sold.
CREATE OR ALTER PROCEDURE dbo.AdjustBookingInventory @booking_id bigint,@mode char(1)
AS
BEGIN
 SET NOCOUNT ON;
 IF @@TRANCOUNT=0 OR @mode NOT IN ('S','R','C') THROW 51010,'Invalid internal call',1;
 DECLARE @need TABLE(room_type_id bigint,d date,qty int,PRIMARY KEY(room_type_id,d));
 INSERT @need SELECT b.room_type_id,n.stay_date,SUM(b.quantity) FROM dbo.BookingRooms b
 JOIN dbo.BookingRoomNights n ON b.booking_room_id=n.booking_room_id WHERE b.booking_id=@booking_id GROUP BY b.room_type_id,n.stay_date;
 IF NOT EXISTS(SELECT 1 FROM @need) THROW 51011,'No booking inventory to adjust',1;
 UPDATE i WITH(UPDLOCK,HOLDLOCK)
 SET reserved_quantity=reserved_quantity-CASE WHEN @mode IN ('S','R') THEN n.qty ELSE 0 END,
     sold_quantity=sold_quantity+CASE WHEN @mode='S' THEN n.qty WHEN @mode='C' THEN -n.qty ELSE 0 END,
     updated_at=SYSUTCDATETIME()
 FROM dbo.RoomTypeInventory i JOIN @need n ON n.room_type_id=i.room_type_id AND n.d=i.stay_date
 WHERE (@mode IN ('S','R') AND reserved_quantity>=n.qty) OR (@mode='C' AND sold_quantity>=n.qty);
 IF @@ROWCOUNT<>(SELECT COUNT(*) FROM @need) THROW 51012,'Inventory inconsistency',1;
END;
GO
CREATE OR ALTER PROCEDURE dbo.ExpireBooking @booking_id bigint
AS
BEGIN
 SET NOCOUNT ON; SET XACT_ABORT ON;
 BEGIN TRY
  BEGIN TRAN;
  DECLARE @s varchar(30),@expires datetime2;
  SELECT @s=booking_status,@expires=hold_expires_at FROM dbo.Bookings WITH(UPDLOCK,HOLDLOCK) WHERE booking_id=@booking_id;
  IF @s='PENDING_PAYMENT' AND @expires<=SYSUTCDATETIME()
  BEGIN
   EXEC dbo.AdjustBookingInventory @booking_id,'R';
   UPDATE dbo.Bookings SET booking_status='EXPIRED' WHERE booking_id=@booking_id;
   INSERT dbo.BookingStatusHistory(booking_id,old_status,new_status,reason) VALUES(@booking_id,@s,'EXPIRED',N'Hết hạn giữ chỗ');
  END;
  COMMIT;
 END TRY BEGIN CATCH IF XACT_STATE()<>0 ROLLBACK; THROW; END CATCH;
END;
GO
CREATE OR ALTER PROCEDURE dbo.CreatePaymentAttempt
 @booking_id bigint,@user_id bigint,@provider varchar(20),@payment_code varchar(50)
AS
BEGIN
 SET NOCOUNT ON; SET XACT_ABORT ON;
 BEGIN TRY
  BEGIN TRAN;
  DECLARE @amount decimal(18,2),@s varchar(30),@expires datetime2,@existing bigint;
  SELECT @amount=total_amount,@s=booking_status,@expires=hold_expires_at FROM dbo.Bookings WITH(UPDLOCK,HOLDLOCK) WHERE booking_id=@booking_id AND user_id=@user_id;
  IF @s IS NULL OR @s<>'PENDING_PAYMENT' OR @expires<=SYSUTCDATETIME() THROW 51013,'Booking not payable',1;
  SELECT @existing=payment_id FROM dbo.Payments WHERE payment_code=@payment_code AND booking_id=@booking_id AND provider=@provider;
  IF @existing IS NULL INSERT dbo.Payments(booking_id,payment_code,provider,amount) VALUES(@booking_id,@payment_code,@provider,@amount);
  COMMIT;
  SELECT payment_id,payment_code,amount,payment_status FROM dbo.Payments WHERE payment_code=@payment_code;
 END TRY BEGIN CATCH IF XACT_STATE()<>0 ROLLBACK; THROW; END CATCH;
END;
GO
CREATE OR ALTER PROCEDURE dbo.ApplyVerifiedPaymentEvent
 @payment_code varchar(50),@provider varchar(20),@gateway_event_id nvarchar(255),
 @gateway_transaction_id nvarchar(255),@amount decimal(18,2),@currency char(3),
 @succeeded bit,@payload_digest binary(32),@signature_verified bit
AS
BEGIN
 SET NOCOUNT ON; SET XACT_ABORT ON;
 IF @signature_verified<>1 OR @signature_verified IS NULL THROW 51014,'Unverified webhook',1;
 BEGIN TRY
  BEGIN TRAN;
  DECLARE @payment bigint,@booking bigint,@s varchar(30),@expires datetime2,@pstatus varchar(20),@expected decimal(18,2),@bookingtotal decimal(18,2),@result varchar(30),@now datetime2;
  SELECT @payment=payment_id,@booking=booking_id FROM dbo.Payments WHERE payment_code=@payment_code AND provider=@provider;
  IF @payment IS NULL THROW 51015,'Unknown payment',1;
  -- Consistent lock order: booking, payment, webhook identity, inventory.
  SELECT @s=booking_status,@expires=hold_expires_at,@bookingtotal=total_amount FROM dbo.Bookings WITH(UPDLOCK,HOLDLOCK) WHERE booking_id=@booking;
  SELECT @pstatus=payment_status,@expected=amount FROM dbo.Payments WITH(UPDLOCK,HOLDLOCK) WHERE payment_id=@payment;
  IF EXISTS(SELECT 1 FROM dbo.PaymentWebhookEvents WITH(UPDLOCK,HOLDLOCK) WHERE provider=@provider AND gateway_event_id=@gateway_event_id)
  BEGIN
   IF NOT EXISTS(SELECT 1 FROM dbo.PaymentWebhookEvents WHERE provider=@provider AND gateway_event_id=@gateway_event_id AND payment_id=@payment AND payload_digest=@payload_digest)
    THROW 51016,'Conflicting webhook identity',1;
   COMMIT; SELECT 'DUPLICATE' AS result; RETURN;
  END;
  SET @now=SYSUTCDATETIME();
  IF @amount<>@expected OR @amount<>@bookingtotal OR @currency<>'VND' OR (@succeeded=1 AND NULLIF(@gateway_transaction_id,N'') IS NULL)
  BEGIN
   SET @result='REVIEW';
   IF @pstatus<>'SUCCEEDED' UPDATE dbo.Payments SET payment_status='REVIEW' WHERE payment_id=@payment;
  END
  ELSE IF @pstatus='SUCCEEDED' SET @result='ALREADY_SUCCEEDED';
  ELSE IF @succeeded=0
  BEGIN
   UPDATE dbo.Payments SET payment_status='FAILED' WHERE payment_id=@payment;
   SET @result='FAILED';
  END
  ELSE
  BEGIN
   UPDATE dbo.Payments SET payment_status='SUCCEEDED',gateway_transaction_id=@gateway_transaction_id,paid_at=@now WHERE payment_id=@payment;
   IF @s='PENDING_PAYMENT' AND @expires>@now
   BEGIN
    EXEC dbo.AdjustBookingInventory @booking,'S';
    UPDATE dbo.Bookings SET booking_status='CONFIRMED' WHERE booking_id=@booking;
    INSERT dbo.BookingStatusHistory(booking_id,old_status,new_status,reason) VALUES(@booking,@s,'CONFIRMED',N'Webhook đã xác minh');
    INSERT dbo.OutboxMessages(event_key,event_type,entity_id) VALUES(CONCAT('booking-confirmed-',@booking),'BOOKING_CONFIRMED',@booking);
    SET @result='CONFIRMED';
   END
   ELSE
   BEGIN
    IF @s='PENDING_PAYMENT'
    BEGIN
     EXEC dbo.AdjustBookingInventory @booking,'R';
     UPDATE dbo.Bookings SET booking_status='EXPIRED' WHERE booking_id=@booking;
     INSERT dbo.BookingStatusHistory(booking_id,old_status,new_status,reason) VALUES(@booking,@s,'EXPIRED',N'Thanh toán đến quá hạn');
    END;
    -- Late or surplus capture: no resurrected booking. Schedule sandbox refund.
    IF @amount>0 INSERT dbo.Refunds(payment_id,refund_code,amount,reason,refund_status)
    VALUES(@payment,CONCAT('RF-',REPLACE(CONVERT(varchar(36),NEWID()),'-','')),@amount,N'Thanh toán trễ hoặc thừa','REQUESTED');
    SET @result='REFUND_REQUIRED';
   END;
  END;
  INSERT dbo.PaymentWebhookEvents(payment_id,provider,gateway_event_id,event_type,payload_digest,signature_verified,result)
  VALUES(@payment,@provider,@gateway_event_id,CASE WHEN @succeeded=1 THEN 'SUCCESS' ELSE 'FAILURE' END,@payload_digest,1,@result);
  COMMIT; SELECT @result AS result;
 END TRY BEGIN CATCH IF XACT_STATE()<>0 ROLLBACK; THROW; END CATCH;
END;
GO
