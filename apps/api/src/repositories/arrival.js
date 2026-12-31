export const ownerEmail =
  "select email from users where id=@uid and status='ACTIVE' and email_verified_at is not null"
export const rate =
  'select count(*) n, datediff(second,max(created_at),sysutcdatetime()) elapsed from arrival_challenges where booking_id=@bid and created_at>dateadd(hour,-1,sysutcdatetime())'
export const issue = `update arrival_challenges set used_at=sysutcdatetime() where booking_id=@bid and used_at is null;
insert arrival_challenges(booking_id,destination,nonce,otp_hmac,issued_by,expires_at)
output inserted.id values(@bid,@mail,@nonce,@digest,@actor,dateadd(minute,5,sysutcdatetime()))`
export const invalidate =
  'update arrival_challenges set used_at=sysutcdatetime() where id=@id and used_at is null'
export const active =
  'select top 1 id,nonce,otp_hmac,destination from arrival_challenges where booking_id=@bid and used_at is null and attempts<5 and expires_at>sysutcdatetime() order by id desc'
export const attempt =
  'update arrival_challenges set attempts=attempts+1,used_at=case when @ok=1 or attempts=4 then sysutcdatetime() else null end where id=@id'
export const occupied =
  "select i.room_id from booking_items i join bookings b on b.id=i.booking_id where b.status='CHECKED_IN'"
