export const captureCapacity = `declare @d date=cast(dateadd(hour,7,sysutcdatetime()) as date);
with live as (select r.id,case when r.operational_status='ACTIVE' and t.is_active=1 then 1 else 0 end flag
from rooms r join room_types t on t.id=r.room_type_id where t.is_sellable=1)
merge supply_history as h using (select l.* from live l outer apply (select top 1 available from supply_history where room_id=l.id and effective_on<=@d order by effective_on desc) old where old.available is null or old.available<>l.flag) s on h.room_id=s.id and h.effective_on=@d
when matched then update set available=s.flag,changed_by=@actor,changed_at=sysutcdatetime()
when not matched then insert(room_id,effective_on,available,changed_by) values(s.id,@d,s.flag,@actor);`
export const supplyQuery = `;with dates as (select cast(@a as date) d union all select dateadd(day,1,d) from dates where dateadd(day,1,d)<@b)
select count(*) available from dates cross join rooms r join room_types t on t.id=r.room_type_id
outer apply (select top 1 available from supply_history where room_id=r.id and effective_on<=d order by effective_on desc) h
where t.is_sellable=1 and (h.available=1 or (h.available is null and not exists(select 1 from supply_history where room_id=r.id) and t.is_active=1 and r.operational_status='ACTIVE'))
and not exists(select 1 from room_blocks where room_id=r.id and (status='ACTIVE' or cast(dateadd(hour,7,ended_at) as date)>d) and start_date<=d and end_date>d) option(maxrecursion 367)`
export const personalQueries = {
  profile: 'select username,email,full_name,phone,birth_date,created_at from users where id=@uid',
  consents:
    'select consent_type,policy_version,accepted_at,withdrawn_at from consents where user_id=@uid',
  bookings:
    'select code,guest_name,guest_phone,guest_email,note,check_in,check_out,status,total,qr_checkout from bookings where user_id=@uid',
  qrPayments:
    'select b.code,t.code transfer_code,t.method,t.amount,t.status,t.created_at,t.received_at,t.refunded_at from experience_transfers t join bookings b on b.id=t.booking_id where b.user_id=@uid and t.is_booking_payment=1',
  payments:
    'select b.code,p.method,p.amount,p.status,p.paid_at from payments p join bookings b on b.id=p.booking_id where b.user_id=@uid',
  refunds:
    'select b.code,f.amount,f.status,f.refunded_at from refunds f join payments p on p.id=f.payment_id join bookings b on b.id=p.booking_id where b.user_id=@uid',
  reviews:
    'select b.code,r.rating,r.comment,r.created_at from reviews r join bookings b on b.id=r.booking_id where b.user_id=@uid',
}
export const alertSources = `select 'PENDING_TIMEOUT' kind,id target_id from payments where status='PENDING' and expires_at<sysutcdatetime()
union all select 'MISSING_EVENT',p.id from payments p where p.status='SUCCEEDED' and p.provider='mock' and not exists(select 1 from payment_events e where e.payment_id=p.id and json_value(payload,'$.scenario')='SUCCESS' and try_convert(decimal(19,0),json_value(payload,'$.amount'))=p.amount)
union all select 'EXCESS_PAYMENT',b.id from bookings b where b.status in ('CONFIRMED','CHECKED_IN','COMPLETED') and
(select sum(amount) from payments where booking_id=b.id and status='SUCCEEDED')>b.total+coalesce((select sum(f.amount) from refunds f join payments p on p.id=f.payment_id where p.booking_id=b.id and f.status<>'REJECTED'),0)
union all select 'MAIL_FAILED',id from notifications_outbox where status='FAILED'
union all select 'REFUND_OVERDUE',id from refunds where status='REQUESTED' and created_at<dateadd(day,-1,sysutcdatetime())`
export async function reconcile(run) {
  await run(
    `insert reconciliation_alerts(kind,target_id) select a.kind,a.target_id from (${alertSources}) a where not exists(select 1 from reconciliation_alerts r where r.kind=a.kind and r.target_id=a.target_id and resolved_at is null)`,
  )
}
export const shiftCondition = ` and (@shift=0 or exists(select 1 from shifts s where s.id=@shift and (exists(select 1 from booking_status_history h where h.booking_id=b.id and h.actor_id=s.staff_id and h.changed_at>=s.opened_at and h.changed_at<=coalesce(s.closed_at,sysutcdatetime())) or exists(select 1 from cash_movements m join payments p on m.payment_id=p.id where m.shift_id=s.id and p.booking_id=b.id))))`
export async function checkShift(run, uid, shift) {
  return (
    !shift ||
    (await run('select id from shifts where id=@shift and staff_id=@uid', { uid, shift })).length === 1
  )
}
export const isFresh =
  'select id from sessions where token_hash=@token and user_id=@uid and revoked_at is null and authenticated_at>dateadd(minute,-5,sysutcdatetime()) and expires_at>sysutcdatetime()'
export const recordFailure = `delete auth_failures where until_at<=sysutcdatetime();
if exists(select 1 from auth_failures where subject_hash=@subject) update auth_failures set attempts=attempts+1,until_at=dateadd(minute,15,sysutcdatetime()) where subject_hash=@subject
else insert auth_failures values(@subject,1,dateadd(minute,15,sysutcdatetime()))`
