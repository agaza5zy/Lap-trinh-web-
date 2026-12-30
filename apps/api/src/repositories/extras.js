export const staffRoom = `select capacity from rooms r join room_types t on t.id=r.room_type_id where r.id=@room_id and t.is_sellable=0 and r.operational_status='ACTIVE'
and exists(select 1 from users u join user_roles a on a.user_id=u.id where u.id=@staff_id and a.role<>'CUSTOMER' and u.status='ACTIVE')
and not exists(select 1 from room_blocks where room_id=r.id and status='ACTIVE' and start_date<@end_date and end_date>@start_date)`

export const assignmentConflicts =
  "select staff_id,room_id,convert(char(10),start_date,23) a,convert(char(10),end_date,23) b from staff_room_assignments where (room_id=@room_id or staff_id=@staff_id) and status='ACTIVE' and start_date<@end_date and end_date>@start_date"

export const assignRoom =
  'insert staff_room_assignments(room_id,staff_id,start_date,end_date) output inserted.id values(@room_id,@staff_id,@start_date,@end_date)'

export const totals = `declare @start datetime2=dateadd(hour,-7,cast(@a as datetime2)),@finish datetime2=dateadd(hour,-7,cast(@b as datetime2))
select (select coalesce(sum(amount),0) from payments where status='SUCCEEDED' and paid_at>=@start and paid_at<@finish) gross,
(select coalesce(sum(amount),0) from refunds where status='SUCCEEDED' and refunded_at>=@start and refunded_at<@finish) refunded,
(select count(*) from bookings where qr_checkout=0 and created_at>=@start and created_at<@finish) bookings,
(select count(*) from bookings where qr_checkout=0 and created_at>=@start and created_at<@finish and status='CANCELLED') cancelled,
(select count(*) from room_nights n join booking_items i on i.id=n.booking_item_id join bookings b on b.id=i.booking_id where n.stay_date>=@a and n.stay_date<@b and n.stay_date<=cast(dateadd(hour,7,sysutcdatetime()) as date) and b.status in ('CHECKED_IN','COMPLETED')) occupied`

export const byMethod =
  "select method,sum(amount) amount from payments where status='SUCCEEDED' and dateadd(hour,7,paid_at)>=@a and dateadd(hour,7,paid_at)<@b group by method"

export const bySource =
  'select source,count(*) count from bookings where qr_checkout=0 and dateadd(hour,7,created_at)>=@a and dateadd(hour,7,created_at)<@b group by source'

export const shiftVariance =
  'select staff_id,sum(variance) variance,sum(counted) counted from shifts where dateadd(hour,7,closed_at)>=@a and dateadd(hour,7,closed_at)<@b group by staff_id'

export const recordSupplement = `insert payments(booking_id,provider,method,amount,provider_ref,idempotency_key,status,created_by,paid_at) values(@bid,'mock',@method,@amount,@ref,@token,'SUCCEEDED',@uid,sysutcdatetime())
insert payment_events(provider,event_key,payment_id,payload,processing_status) values('mock',@event,scope_identity(),@payload,'HANDLED')`

export const commandReceipt = 'select * from command_receipts where actor=@actor and token=@token'

export const updateStay = `insert booking_changes(booking_id,old_start,old_end,old_total,old_rates,actor,reason)
select id,check_in,check_out,total,(select * from booking_nightly_rates where booking_item_id=@item for json path),@actor,@why from bookings where id=@bid
if @staying=0 begin delete room_nights where booking_item_id=@item; delete booking_nightly_rates where booking_item_id=@item; end
update booking_items set room_id=@room where id=@item
update bookings set check_in=@a,check_out=@b,total=@total,subtotal=@subtotal,discount=@discount where id=@bid
insert booking_status_history(booking_id,from_status,to_status,actor_id,reason) select id,status,status,@actor,@why from bookings where id=@bid`

export const saveReceipt = 'insert command_receipts values(@actor,@token,@digest,@result)'

export const reviewByBooking = 'select booking_id from reviews where booking_id=@id'

export const addReview = 'insert reviews(booking_id,rating,comment) values(@bid,@rating,@comment)'

export const publishedReviews =
  'select v.rating,v.comment,v.reply,v.created_at from reviews v join booking_items i on i.booking_id=v.booking_id join room_types t on t.id=i.room_type_id where v.hidden=0 and t.is_sellable=1 and t.id=@id order by v.created_at desc'

export const activeShift = 'select * from shifts where staff_id=@uid and closed_at is null'

export const openShift =
  'insert shifts(staff_id,opening,note,opening_note) values(@uid,@amount,@note,@note)'

export const closeShift =
  "update shifts set counted=@amount,note=@note,closed_at=sysutcdatetime(),variance=@amount-opening-coalesce((select sum(amount) from cash_movements where shift_id=@sid and reason<>'CASH_BANK_DEMO'),0) where id=@sid"

export const addMovement = 'insert cash_movements(shift_id,amount,reason) values(@sid,@amount,@note)'

export const transferSource =
  "select room_id,staff_id,convert(char(10),start_date,23) a,convert(char(10),end_date,23) b from staff_room_assignments where id=@id and status='ACTIVE'"

export const endAssignment = "update staff_room_assignments set status='TRANSFERRED' where id=@id"

export const shortenAssignment = 'update staff_room_assignments set end_date=@date where id=@id'

export const recordTransfer =
  'insert assignment_transfers(old_id,new_id,actor,reason) values(@old,@next,@actor,@reason)'

export const releaseAssignment =
  "update staff_room_assignments set status='ENDED' output inserted.id where id=@id and status='ACTIVE'"
