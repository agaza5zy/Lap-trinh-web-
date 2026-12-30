export const clearFailures = 'delete auth_failures where subject_hash=@subject'

export const failedAttempts =
  'select attempts from auth_failures where subject_hash=@subject and until_at>sysutcdatetime() and attempts>=5'

export const credential = 'select username,password_hash from users where id=@id'

export const reauthenticate =
  'update sessions set authenticated_at=sysutcdatetime() where token_hash=@token and user_id=@id and revoked_at is null'

export const privacyHistory =
  'select id,kind,created_at,processed_at from privacy_requests where user_id=@id order by id desc'

export const markExported =
  "update privacy_requests set processed_at=sysutcdatetime(),processed_by=@id where kind='EXPORT' and user_id=@id and processed_at is null"
