export const identity =
  "select u.id,u.username,u.status,a.role from users u join user_roles a on a.user_id=u.id join oauth_identities o on o.user_id=u.id where o.provider='google' and o.provider_subject=@sub"

export const linkIdentity = "insert oauth_identities values(@id,'google',@sub)"

export const emailOwner = 'select id from users where email=@mail'

export const createAccount =
  "insert users(email,full_name,email_verified_at) values(@mail,@name,sysutcdatetime()); declare @uid int=scope_identity(); insert user_roles values(@uid,'CUSTOMER'); insert oauth_identities values(@uid,'google',@sub);select @uid id"

export const consumeFlow =
  'delete oauth_states output deleted.* where state_hash=@s and browser_hash=@b and expires>sysutcdatetime()'

export const startFlow =
  'insert oauth_states values(@s,@b,@nonce,@v,dateadd(minute,10,sysutcdatetime()),@link)'

export const credential = 'select password_hash from users where id=@id'
