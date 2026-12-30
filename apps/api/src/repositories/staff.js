export const roomMap = `select r.id,r.room_number,r.floor,r.room_type_id,t.name,t.is_sellable,r.operational_status,r.housekeeping_status,
case when exists(select 1 from room_blocks where room_id=r.id and start_date<=@today and end_date>@today and status='ACTIVE') then 'BLOCKED'
when exists(select 1 from booking_items i join bookings b on b.id=i.booking_id where i.room_id=r.id and b.status='CHECKED_IN') then 'OCCUPIED'
when exists(select 1 from room_nights n join booking_items bi on bi.id=n.booking_item_id join bookings bn on bn.id=bi.booking_id where n.room_id=r.id and n.stay_date=@today and (bn.status<>'PENDING_PAYMENT' or bn.expires_at>sysutcdatetime())) then 'RESERVED' else 'FREE' end occupancy,
(select top 1 assigned_to from housekeeping_tasks where room_id=r.id and status='CLEANING' and completed_at is null order by id desc) cleaner,
(select top 1 note from housekeeping_tasks h where h.room_id=r.id and h.status='DAMAGE' and completed_at is null order by id desc) damage
from rooms r join room_types t on t.id=r.room_type_id `

export const markDirty =
  "update rooms set housekeeping_status='DIRTY' where id=@room; insert housekeeping_tasks(room_id,status) values(@room,'DIRTY')"

export const paymentByToken = 'select * from payments where booking_id=@bid and idempotency_key=@token'

export const activeShift = 'select id from shifts where staff_id=@uid and closed_at is null'

export const cashPayment =
  "insert payments(booking_id,provider,method,amount,provider_ref,idempotency_key,status,created_by,paid_at) output inserted.id values(@bid,'desk',@method,@amount,@ref,@token,'SUCCEEDED',@actor,sysutcdatetime())"

export const recordCash =
  'insert cash_movements(shift_id,payment_id,amount,reason) select id,@payment,@amount,@method from shifts where staff_id=@actor and closed_at is null'

export const serviceReceipt = 'select action_hash from action_keys where actor=@actor and token=@token'

export const rememberService =
  'insert action_keys(actor,token,action_hash) values(@actor,@token,@digest)'

export const dashboardFilter =
  "where (b.check_in=@date or b.check_out=@date or (b.status='CHECKED_IN' and b.check_in<=@date and b.check_out>=@date))"

export const countDirty = "select count(*) n from rooms where housekeeping_status='DIRTY'"

export const floorFilter = ' where (@floor=0 or r.floor=@floor) order by r.floor,r.id'

export const services = 'select * from services where is_active=1'

export const occupiedRoom =
  "select b.id from bookings b join booking_items i on i.booking_id=b.id where i.room_id=@room and b.status='CHECKED_IN'"

export const recordGuest =
  'insert guest_stays(item_id,guest_name,verified_by) values(@item,@name,@actor)'

export const servicePrice = 'select price from services where id=@id and is_active=1'

export const addService =
  'insert booking_services values(@bid,@sid,@qty,@price,@actor); update bookings set total=total+@qty*@price where id=@bid'

export const closeStay = 'update guest_stays set departed=sysutcdatetime() where item_id=@item'

export const moveRoom =
  'update room_nights set room_id=@room where booking_item_id=@item and stay_date>=@a; update booking_items set room_id=@room where id=@item; insert booking_status_history(booking_id,from_status,to_status,actor_id,reason) values(@bid,@status,@status,@actor,@why)'

export const byRoom = ' where r.id=@room'

export const reportDamage =
  "insert housekeeping_tasks(room_id,assigned_to,status,note) values(@room,@actor,'DAMAGE',@note)"

export const updateCleaning =
  "update rooms set housekeeping_status=@state where id=@room; update housekeeping_tasks set completed_at=sysutcdatetime() where room_id=@room and status<>'DAMAGE' and completed_at is null;insert housekeeping_tasks(room_id,assigned_to,status,note,completed_at) values(@room,@actor,@state,@note,case when @state<>'CLEANING' then sysutcdatetime() end)"

export const ledger =
  'select m.id,m.amount,m.reason,m.created_at,p.method,b.code from cash_movements m left join payments p on m.payment_id=p.id left join bookings b on b.id=p.booking_id where m.shift_id=@sid order by m.id desc'

export const myShifts =
  "select s.*,coalesce((select sum(amount) from cash_movements where shift_id=s.id and reason<>'CASH_BANK_DEMO'),0) movements from shifts s where staff_id=@uid order by id desc"
