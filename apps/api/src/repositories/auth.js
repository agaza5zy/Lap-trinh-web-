export const issueSession =
  'update sessions set revoked_at=sysutcdatetime() where token_hash=@prev; insert sessions(user_id,token_hash,expires_at,last_seen_at,authenticated_at) values(@id,@t,dateadd(day,7,sysutcdatetime()),sysutcdatetime(),case when @refresh=0 then sysutcdatetime() else (select authenticated_at from sessions where token_hash=@prev) end)'

export const revokeSessions =
  'update sessions set revoked_at=sysutcdatetime() where user_id=@id and revoked_at is null'

export const otpRate =
  'select count(*) n,max(created_at) latest from auth_challenges where user_id=@id and created_at>dateadd(hour,-1,sysutcdatetime())'

export const createOtp =
  'update auth_challenges set used_at=sysutcdatetime() where user_id=@id and purpose=@purpose and used_at is null; insert auth_challenges(user_id,purpose,destination,otp_hmac,expires_at) values(@id,@purpose,@destination,@digest,dateadd(minute,5,sysutcdatetime()))'

export const activeOtp =
  'select top 1 * from auth_challenges where user_id=@id and purpose=@purpose and used_at is null and attempts<5 and expires_at>sysutcdatetime() order by id desc'

export const countAttempt =
  'update auth_challenges set attempts=attempts+1,used_at=case when @ok=1 then sysutcdatetime() else null end where id=@id'

export const byIdentifier =
  "select id,email,password_hash,username,email_verified_at from users where (username=@x or email=@x) and status='ACTIVE'"

export const duplicateAccount = 'select id from users where username=@u or email=@m'

export const registerAccount = `insert users(username,email,password_hash,full_name,phone,birth_date) values(@username,@email,@digest,@fullName,@phone,@birthDate)
declare @uid int=scope_identity()
insert user_roles values(@uid,'CUSTOMER')
insert consents(user_id,consent_type,policy_version,accepted_at) values(@uid,'terms','3.1',sysutcdatetime())
select @uid id`

export const verifyEmail =
  'update users set email_verified_at=sysutcdatetime() where id=@id and email=@mail'

export const saveReset = 'insert resets values(@digest,@id,dateadd(minute,10,sysutcdatetime()))'

export const consumeReset =
  'delete resets output deleted.user_id id where digest=@token and expires>sysutcdatetime()'

export const invalidateOtps =
  'update auth_challenges set used_at=sysutcdatetime() where user_id=@id and used_at is null'

export const resetPassword =
  'delete resets where user_id=@id; update users set password_hash=@digest output inserted.email where id=@id'

export const byUserId = 'where u.id=@id'

export const activeCredential =
  "select id from users where id=@id and password_hash=@digest and status='ACTIVE'"

export const logout = 'update sessions set revoked_at=sysutcdatetime() where token_hash=@t'

export const validateRefresh =
  'select id from sessions where token_hash=@t and revoked_at is null and expires_at>sysutcdatetime()'

export const updateProfile =
  "update privacy_requests set processed_at=sysutcdatetime(),processed_by=@id where user_id=@id and kind='CORRECT' and processed_at is null; update users set full_name=@fullName,phone=@phone,birth_date=@birthDate,username=@username where id=@id; insert consents(user_id,consent_type,policy_version,accepted_at) values(@id,'terms','3.1',sysutcdatetime())"

export const changePassword =
  'update users set password_hash=@digest where id=@id; delete resets where user_id=@id'

export const updateEmail =
  'update users set email=@mail,email_verified_at=sysutcdatetime() where id=@id; delete resets where user_id=@id'

export const createPrivacyRequest = 'insert privacy_requests(user_id,kind) values(@uid,@kind)'
