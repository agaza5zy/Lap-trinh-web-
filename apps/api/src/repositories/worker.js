export const remind = `declare @tomorrow date=dateadd(day,1,cast(dateadd(hour,7,sysutcdatetime()) as date))
  insert notifications_outbox(template,recipient,payload,dedup_key)
  select m.kind,b.guest_email,(select b.code code,b.total total for json path,without_array_wrapper),concat(m.kind,'-',b.id,'-',convert(char(10),@tomorrow,23))
  from bookings b cross apply(values(case when b.status='CONFIRMED' then 'ARRIVAL' else 'DEPARTURE' end)) m(kind)
  where b.qr_checkout=0 and b.guest_email is not null and ((b.status='CONFIRMED' and b.check_in=@tomorrow) or (b.status='CHECKED_IN' and b.check_out=@tomorrow))
  and not exists(select 1 from notifications_outbox o where o.dedup_key=concat(m.kind,'-',b.id,'-',convert(char(10),@tomorrow,23)))`

export const leaseMail = `update top(20) notifications_outbox set lease_until=dateadd(minute,5,sysutcdatetime()),attempts=attempts+1 output inserted.*
where (@filter is null or template=@filter) and status='PENDING' and (lease_until is null or lease_until<sysutcdatetime()) and (next_retry_at is null or next_retry_at<=sysutcdatetime())`

export const finishMail =
  'update notifications_outbox set status=@status,lease_until=null,next_retry_at=dateadd(minute,power(2,attempts),sysutcdatetime()) where id=@id'

export const expirePayments =
  "update payments set status='EXPIRED',updated_at=sysutcdatetime() where status='PENDING' and expires_at<=sysutcdatetime()"
