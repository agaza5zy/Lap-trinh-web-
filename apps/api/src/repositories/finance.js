export const refundByToken = 'select * from refunds where idempotency_key=@token'

export const refundableAmount =
  "select amount-coalesce((select sum(amount) from refunds where payment_id=p.id and status<>'REJECTED'),0) remaining from payments p where id=@payment and status='SUCCEEDED'"

export const insertRefund =
  "insert refunds(payment_id,amount,reason,status,requested_by,idempotency_key) output inserted.id values(@payment,@amount,@why,'REQUESTED',@actor,@token)"

export const paidAmounts =
  "select id,amount-coalesce((select sum(amount) from refunds where payment_id=p.id and status<>'REJECTED'),0) remaining from payments p where booking_id=@id and status='SUCCEEDED' order by id"

export const typeByReference =
  "select i.room_type_id from booking_items i join payments p on p.booking_id=i.booking_id where p.provider='mock' and p.provider_ref=@ref"

export const paymentByReference = "select * from payments where provider='mock' and provider_ref=@ref"

export const byBooking = 'where b.id=@id'

export const eventByKey = "select * from payment_events where provider='mock' and event_key=@key"

export const settlePayment = `insert payment_events(provider,event_key,payment_id,payload,processing_status) values('mock',@key,@id,@payload,'HANDLED')
update payments set status=@status,paid_at=case when @status='SUCCEEDED' then sysutcdatetime() end,updated_at=sysutcdatetime(),failure_reason=@why where id=@id`

export const voucherAvailable =
  "select code from vouchers where code=@code and usage_limit>(select count(*) from bookings where voucher=@code and status not in ('CANCELLED','EXPIRED'))"

export const reinstateStay =
  'update booking_items set room_id=@room where id=@item; insert room_nights select @room,stay_date,@item from booking_nightly_rates where booking_item_id=@item'

export const expireOtherPayments =
  "update payments set status='EXPIRED' where booking_id=@id and status='PENDING'"

export const byPayment = 'select * from payments where id=@id'

export const paymentByToken = 'select * from payments where booking_id=@id and idempotency_key=@token'

export const pendingPayment = "select * from payments where booking_id=@id and status='PENDING'"

export const createPayment =
  "insert payments(booking_id,provider,method,amount,provider_ref,idempotency_key,status,created_by,expires_at) output inserted.* select id,'mock',@method,total,@ref,@token,'PENDING',@actor,expires_at from bookings where id=@id"

export const pendingRefund =
  "select f.*,p.booking_id from refunds f join payments p on p.id=f.payment_id where f.id=@id and f.status='REQUESTED'"

export const decideRefund =
  "update refunds set approved_by=@actor,status=@status,provider_ref=@ref,decision=@why,refunded_at=case when @status='SUCCEEDED' then sysutcdatetime() end where id=@id"
