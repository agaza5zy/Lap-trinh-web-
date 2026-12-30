export const directory =
  'select u.id,u.username,u.full_name,u.email,u.phone,u.status,a.role from users u join user_roles a on a.user_id=u.id '

export const alerts =
  'select * from reconciliation_alerts order by case when resolved_at is null then 0 else 1 end,id desc'

export const transfers = 'select * from assignment_transfers order by id desc'

export const roomTypes = 'select * from room_types'

export const priceRules = 'select * from price_rules order by id desc'

export const services = 'select * from services'

export const vouchers = 'select * from vouchers'

export const blocks = 'select * from room_blocks order by id desc'

export const staffOnly = "where a.role<>'CUSTOMER'"

export const customerOnly = "where a.role='CUSTOMER'"

export const payments =
  "select p.id,b.code,p.booking_id,p.amount,p.provider,p.method,p.status,p.paid_at,p.provider_ref,p.is_simulated,case when p.status='PENDING' and p.expires_at<=sysutcdatetime() then 1 when p.status='SUCCEEDED' and p.provider='mock' and not exists(select 1 from payment_events where payment_id=p.id) then 1 else 0 end discrepancy from payments p join bookings b on b.id=p.booking_id order by p.id desc"

export const refunds =
  'select f.*,b.code from refunds f join payments p on p.id=f.payment_id join bookings b on p.booking_id=b.id order by f.id desc'

export const audit = 'select * from audit_logs order by id desc'

export const reviews = 'select * from reviews order by created_at desc'

export const assignments = 'select * from staff_room_assignments order by id desc'

export const shifts = 'select * from shifts order by id desc'

export const privacy = 'select * from privacy_requests order by id desc'

export const outbox =
  'select id,template,status,attempts,next_retry_at from notifications_outbox order by id desc'

export const countOpenAlerts =
  'select count(*) pending from reconciliation_alerts where resolved_at is null'

export const alertById =
  'select kind,target_id from reconciliation_alerts where id=@id and resolved_at is null'

export const selectActiveAlert = 'select * from ('

export const resolveAlert =
  'update reconciliation_alerts set resolved_at=sysutcdatetime(),resolved_by=@actor,resolution=@reason where id=@id'

export const retryMail =
  "update notifications_outbox set attempts=0,status='PENDING',next_retry_at=null,lease_until=null output inserted.id where id=@id and status='FAILED'"

export const savePolicy =
  "insert settings_history(version,policy,actor) values(@v,@old,@actor);update hotel_settings set value=@value,version=version+1,updated_by=@actor where setting_key='policy'"

export const duplicateStaff = 'select id from users where email=@email or username=@username'

export const createStaff =
  'insert users(username,email,full_name,phone,password_hash,email_verified_at) values(@username,@email,@full_name,@phone,@digest,sysutcdatetime());declare @uid int=scope_identity();insert user_roles values(@uid,@role);select @uid id'

export const byUserId = 'where u.id=@id'

export const otherAdmins = "where u.status='ACTIVE' and a.role='ADMIN' and u.id<>@id"

export const changeAccess =
  'update users set status=@status where id=@id;update user_roles set role=@role where user_id=@id;update sessions set revoked_at=sysutcdatetime() where user_id=@id'

export const privacyRequest = 'select * from privacy_requests where id=@id and processed_at is null'

export const customerRole = "select user_id from user_roles where user_id=@id and role='CUSTOMER'"

export const activeReservations =
  "select id from bookings where user_id=@id and status in ('PENDING_PAYMENT','CONFIRMED','CHECKED_IN')"

export const anonymize = `update notifications_outbox set recipient='deleted@invalid.test',status=case when status='PENDING' then 'FAILED' else status end where recipient=(select email from users where id=@id)
update auth_challenges set destination=null,used_at=sysutcdatetime() where user_id=@id
delete resets where user_id=@id
update guest_stays set guest_name=N'Đã ẩn danh' where item_id in (select i.id from booking_items i join bookings b on b.id=i.booking_id where b.user_id=@id)
update users set email=concat('deleted',id,'@invalid.test'),username=null,full_name=N'Đã ẩn danh',phone=null,birth_date=null,password_hash=null,status='LOCKED' where id=@id
update sessions set revoked_at=sysutcdatetime() where user_id=@id
delete oauth_identities where user_id=@id
update bookings set guest_name=N'Đã ẩn danh',guest_phone='',guest_email=null,note=null where user_id=@id`

export const completeRequest =
  'update privacy_requests set processed_at=sysutcdatetime(),decision=@reason,processed_by=@actor where id=@id'

export const createRoomType =
  'insert room_types(code,name,capacity,base_price,description,amenities,is_sellable,is_active) output inserted.id values(@code,@name,@capacity,@base_price,@description,@amenities,1,@is_active)'

export const sellableType = 'select id from room_types where id=@id and is_sellable=1'

export const conflictingGuests =
  "select i.id from booking_items i join bookings b on b.id=i.booking_id where room_type_id=@id and b.status in ('CONFIRMED','CHECKED_IN','PENDING_PAYMENT') and (@active=0 or guest_count>@capacity)"

export const updateType =
  'update room_types set name=@name,capacity=@capacity,base_price=@base_price,description=@description,amenities=@amenities,is_active=@is_active where id=@id'

export const createRoom =
  'insert rooms(room_number,floor,room_type_id) output inserted.id values(@room_number,@floor,@room_type_id)'

export const occupiedNights =
  "select room_id from room_nights where room_id=@id and stay_date>=@today union select room_id from staff_room_assignments where room_id=@id and status='ACTIVE' and end_date>@today"

export const changeRoomStatus = 'update rooms set operational_status=@operational_status where id=@id'

export const roomTypeForRoom = 'select room_type_id from rooms where id=@room_id'

export const conflicts = `select room_id from room_nights where room_id=@room_id and stay_date>=@start_date and stay_date<@end_date
union select room_id from staff_room_assignments where room_id=@room_id and status='ACTIVE' and start_date<@end_date and end_date>@start_date
union select room_id from room_blocks where room_id=@room_id and status='ACTIVE' and start_date<@end_date and end_date>@start_date`

export const createBlock =
  'insert room_blocks(room_id,start_date,end_date,reason,created_by) values(@room_id,@start_date,@end_date,@reason,@actor)'

export const endBlock =
  "update room_blocks set status='ENDED',ended_at=sysutcdatetime() where id=@id and status='ACTIVE';update housekeeping_tasks set completed_at=sysutcdatetime() where room_id=(select room_id from room_blocks where id=@id) and status='DAMAGE' and completed_at is null"

export const rateConflicts =
  'select id from price_rules where id<>@id and room_type_id=@room_type_id and kind=@kind and is_active=1 and start_date<=@end_date and end_date>=@start_date'

export const updateRate =
  'update price_rules set room_type_id=@room_type_id,start_date=@start_date,end_date=@end_date,kind=@kind,price=@price,is_active=@is_active output inserted.id where id=@id'

export const insertRate =
  'insert price_rules(room_type_id,start_date,end_date,kind,price,is_active) output inserted.id values(@room_type_id,@start_date,@end_date,@kind,@price,@is_active)'

export const updateService =
  'update services set name=@name,price=@price,is_active=@is_active where id=@id'

export const insertService = 'insert services values(@name,@price,@is_active)'

export const saveVoucher =
  'if exists(select 1 from vouchers where code=@code) update vouchers set percent_off=@percent_off,max_discount=@max_discount,min_total=@min_total,usage_limit=@usage_limit,starts=@starts,ends=@ends,type_id=@type_id,active=@active where code=@code else insert vouchers values(@code,@percent_off,@max_discount,@min_total,@usage_limit,@starts,@ends,@type_id,@active)'

export const moderateReview =
  'update reviews set hidden=@hidden,reason=@reason,reply=@reply where booking_id=@id'
