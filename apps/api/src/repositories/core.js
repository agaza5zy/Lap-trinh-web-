export const audit =
  'insert audit_logs(actor_id,action,target_id,result,correlation_id,metadata) values(@actor,@action,@target,@result,@cid,@meta)'

export const users =
  'select u.id,u.username,u.email,u.full_name fullName,u.phone,convert(char(10),u.birth_date,23) birthDate,u.email_verified_at verified,a.role,u.status from users u join user_roles a on a.user_id=u.id '

export const activeSession =
  "join sessions s on s.user_id=u.id where s.token_hash=@t and s.revoked_at is null and s.expires_at>sysutcdatetime() and s.last_seen_at>dateadd(hour,-24,sysutcdatetime()) and u.status='ACTIVE'"

export const touchSession =
  'update sessions set last_seen_at=sysutcdatetime() where token_hash=@t and last_seen_at<dateadd(minute,-1,sysutcdatetime())'
