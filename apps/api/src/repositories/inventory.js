export const publicTypes = `select t.*, (select top 1 url from room_images where room_type_id=t.id order by sort_order,id desc) image,
(select avg(cast(v.rating as decimal(4,2))) from reviews v join booking_items i on i.booking_id=v.booking_id where i.room_type_id=t.id and v.hidden=0) rating
from room_types t where t.is_sellable=1 and t.is_active=1`

export const readPolicy = "select value,version from hotel_settings where setting_key='policy'"

export const lockType =
  "declare @rc int,@resource nvarchar(100)=concat('roomtype:',@type); exec @rc=sys.sp_getapplock @Resource=@resource,@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=5000; if @rc<0 throw 51000,'LOCK_TIMEOUT',1;"

export const availableRooms = `select r.id,r.room_number,r.room_type_id,r.housekeeping_status from rooms r join room_types t on t.id=r.room_type_id
where r.operational_status='ACTIVE' and t.is_sellable=1 and t.is_active=1 and (@type=0 or t.id=@type)
and not exists(select 1 from room_blocks where room_id=r.id and status='ACTIVE' and start_date<@b and end_date>@a)
and not exists(select 1 from room_nights n join booking_items i on i.id=n.booking_item_id join bookings b on b.id=i.booking_id where n.room_id=r.id and n.stay_date>=@a and n.stay_date<@b and b.id<>@ignore and (b.status<>'PENDING_PAYMENT' or b.expires_at>sysutcdatetime())) order by r.id`

export const typeFilter = ' and capacity>=@g and (@type=0 or id=@type) order by base_price'

export const activeRules =
  'select *,convert(char(10),start_date,23) a,convert(char(10),end_date,23) b from price_rules where is_active=1'

export const eligibleVoucher = `select * from vouchers v where code=@code and active=1 and @today between starts and ends and (type_id is null or type_id=@type) and min_total<=@total and usage_limit>(select count(*) from bookings b where voucher=v.code and b.id<>@ignore and status not in ('EXPIRED','CANCELLED') and (status<>'PENDING_PAYMENT' or expires_at>sysutcdatetime()))`

export const transition = `update bookings set status=@status where id=@id
insert booking_status_history(booking_id,from_status,to_status,actor_id,reason) values(@id,@old,@status,@actor,@reason)
if @status in ('CANCELLED','EXPIRED','NO_SHOW','COMPLETED') delete n from room_nights n join booking_items i on i.id=n.booking_item_id where i.booking_id=@id and (@status<>'COMPLETED' or n.stay_date>=@today)`

export const enqueue =
  'insert notifications_outbox(template,recipient,payload,dedup_key) values(@template,@email,@payload,@key)'

export const overdueBookings = `select * from bookings where (status='PENDING_PAYMENT' and expires_at<=sysutcdatetime()) or (status='CONFIRMED' and dateadd(hour,cast(json_value(policy_snapshot,'$.noShow') as int),dateadd(day,1,cast(check_in as datetime2)))<=dateadd(hour,7,sysutcdatetime()))`

export const expirePayments =
  "update p set status='EXPIRED' from payments p join bookings b on b.id=p.booking_id where p.status in ('PENDING','CREATED') and b.status in ('EXPIRED','CANCELLED')"

export const allocate = `insert room_nights select @room,[date],@item from openjson(@data) with ([date] date)
insert booking_nightly_rates select @item,[date],price from openjson(@data) with ([date] date,price bigint)`

export const bookingSummary = `select b.id,b.code,b.user_id,b.guest_name,b.guest_phone,b.guest_email,b.arrival_email,b.note,b.source,b.guest_count,b.status,b.subtotal,b.discount,b.total,b.policy_snapshot,b.voucher,b.created_at,b.qr_checkout,(select status from experience_transfers where booking_id=b.id and is_booking_payment=1) qr_status,convert(char(10),b.check_in,23) checkIn,convert(char(10),b.check_out,23) checkOut,b.expires_at expiresAt,i.room_type_id roomTypeId,i.room_id roomId,i.id itemId,t.name,r.room_number roomNumber,r.housekeeping_status cleaning,
coalesce((select sum(amount) from payments where booking_id=b.id and status='SUCCEEDED'),0)-coalesce((select sum(f.amount) from refunds f join payments p on p.id=f.payment_id where p.booking_id=b.id and f.status<>'REJECTED'),0) paid
from bookings b join booking_items i on b.id=i.booking_id join room_types t on t.id=i.room_type_id join rooms r on r.id=i.room_id `

export const ownedBooking = 'where b.id=@id and (@staff=1 or b.user_id=@uid)'

export const replay =
  'select id,payload_hash from bookings where created_by=@uid and idempotency_key=@token'

export const createBooking = `insert bookings(code,user_id,guest_name,guest_phone,guest_email,note,source,check_in,check_out,guest_count,status,expires_at,subtotal,discount,total,policy_snapshot,idempotency_key,created_by,payload_hash,voucher,qr_checkout,arrival_email)
values(@code,@owner,@guest,@phone,@mail,@note,@source,@a,@b,@guests,@status,case when @source='WEB' then dateadd(minute,15,sysutcdatetime()) end,@subtotal,@discount,@total,@policy,@token,@uid,@digest,@voucher,case when @source='WEB' then 1 else 0 end,@arrivalEmail)
declare @booking int=scope_identity()
insert booking_items values(@booking,@room,@type)
declare @item int=scope_identity()
insert room_nights select @room,[date],@item from openjson(@data) with ([date] date)
insert booking_nightly_rates select @item,[date],price from openjson(@data) with ([date] date,price bigint)
insert booking_status_history(booking_id,to_status,actor_id) values(@booking,@status,@uid)
insert audit_logs(actor_id,action,target_id,result,correlation_id) values(@uid,@status,@booking,'OK',@cid)
if @source<>'WEB' insert notifications_outbox(template,recipient,payload,dedup_key) values(@status,@mail,(select @code code,@total total for json path,without_array_wrapper),concat(@booking,'-',@status))
select @booking id`

export const typeById = ' and id=@id'

export const calendarType = ' and id=@id'

export const calendarRules =
  'select *,convert(char(10),start_date,23) a,convert(char(10),end_date,23) b from price_rules where is_active=1'

export const searchFilter =
  "where (@staff=1 or b.user_id=@uid) and (@search='' or charindex(@search,concat(b.code,N' ',b.guest_name,N' ',b.guest_phone,N' ',case when b.status in ('CHECKED_IN','COMPLETED') then r.room_number end) collate Vietnamese_CI_AI)>0)"

export const bookingStatusFilter = " and (@status='' or b.status=@status)"

export const searchCount =
  'select count(*) total from bookings b join booking_items i on i.booking_id=b.id join rooms r on r.id=i.room_id '

export const history =
  'select to_status,changed_at,reason from booking_status_history where booking_id=@id order by id'

export const payments =
  'select id,provider,method,amount,status,paid_at from payments where booking_id=@id'

export const refunds =
  'select f.id,f.status,f.amount from refunds f join payments p on p.id=f.payment_id where p.booking_id=@id'

export const services =
  'select s.name,b.quantity,b.unit_price from booking_services b join services s on s.id=b.service_id where b.booking_id=@id'

export const monthAvailability = `with dates as (select cast(@start as date) d union all select dateadd(day,1,d) from dates where d<eomonth(d))
select convert(char(10),d,23) stay,count(*) availableCount from dates cross join rooms r
where d>=@today and r.room_type_id=@type and r.operational_status='ACTIVE'
and not exists(select 1 from room_blocks where room_id=r.id and status='ACTIVE' and start_date<=d and end_date>d)
and not exists(select 1 from room_nights n join booking_items i on i.id=n.booking_item_id join bookings b on b.id=i.booking_id where n.room_id=r.id and n.stay_date=d and (b.status<>'PENDING_PAYMENT' or b.expires_at>sysutcdatetime())) group by d`

export const bookingReview = 'select rating,comment,created_at from reviews where booking_id=@id'
