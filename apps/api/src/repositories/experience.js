export const settings =
  'select enabled, case when bidv_image is null then 0 else 1 end bidv, case when momo_image is null then 0 else 1 end momo from experience_settings where id=1'
export const toggle = 'update experience_settings set enabled=@enabled where id=1'
export const image = {
  BIDV: 'select bidv_image image,bidv_mime mime from experience_settings where id=1',
  MOMO: 'select momo_image image,momo_mime mime from experience_settings where id=1',
}
export const upload = {
  BIDV: 'update experience_settings set bidv_image=@image,bidv_mime=@mime,enabled=0 where id=1',
  MOMO: 'update experience_settings set momo_image=@image,momo_mime=@mime,enabled=0 where id=1',
}
const fields =
  'id,code,booking_id,is_booking_payment,method,amount,status,created_at,reported_at,received_at,refunded_at,rejection_reason'
export const byToken = 'select ' + fields + ' from experience_transfers where access_hash=@hash'
export const byId = 'select ' + fields + ' from experience_transfers where id=@id'
export const insert =
  'insert experience_transfers(code,access_hash,booking_id,method) output inserted.id values(@code,@hash,@booking,@method)'
export const report =
  "update experience_transfers set status='REPORTED',reported_at=sysutcdatetime() where id=@id and status='CREATED'"
export const list =
  'select ' +
  fields +
  ',received_by,refunded_by,receipt_ref,refund_ref,(select b.status from bookings b where b.id=experience_transfers.booking_id) booking_status,(select b.code from bookings b where b.id=experience_transfers.booking_id) booking_code from experience_transfers order by id desc offset @offset rows fetch next 50 rows only'
export const transitions = {
  receive:
    "update experience_transfers set status='RECEIVED',received_at=sysutcdatetime(),received_by=@actor,receipt_ref=@ref where id=@id",
  refund:
    "update experience_transfers set status='REFUNDED',refunded_at=sysutcdatetime(),refunded_by=@actor,refund_ref=@ref where id=@id",
  reject: "update experience_transfers set status='REJECTED',rejection_reason=@reason where id=@id",
}
export const booking = 'select user_id from bookings where id=@id'

export const byBooking =
  'select ' + fields + ' from experience_transfers where booking_id=@booking and is_booking_payment=1'
export const insertBooking =
  'insert experience_transfers(code,access_hash,booking_id,method,is_booking_payment) output inserted.id values(@code,@hash,@booking,@method,1)'
export const extendHold =
  "update bookings set expires_at=dateadd(hour,24,sysutcdatetime()) where id=@id and qr_checkout=1 and status='PENDING_PAYMENT' and expires_at>sysutcdatetime()"

export const receiptById = 'select receipt_ref from experience_transfers where id=@id'
