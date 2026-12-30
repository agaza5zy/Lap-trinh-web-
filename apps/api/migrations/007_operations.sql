ALTER TABLE sessions ADD authenticated_at datetime2 NULL
ALTER TABLE room_blocks ADD ended_at datetime2 NULL
ALTER TABLE privacy_requests ADD decision nvarchar(300) NULL, processed_by int NULL REFERENCES users(id)
ALTER TABLE shifts ADD opening_note nvarchar(300) NULL
CREATE UNIQUE INDEX ux_cash_once ON cash_movements(payment_id) WHERE payment_id IS NOT NULL
CREATE TABLE supply_history(
 room_id int NOT NULL REFERENCES rooms(id),
 effective_on date NOT NULL,
 available bit NOT NULL,
 changed_by int NULL REFERENCES users(id),
 changed_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
 PRIMARY KEY(room_id,effective_on))
INSERT supply_history(room_id,effective_on,available)
SELECT r.id,'19000101',CASE WHEN t.is_active=1 AND r.operational_status='ACTIVE' THEN 1 ELSE 0 END
FROM rooms r JOIN room_types t ON t.id=r.room_type_id WHERE t.is_sellable=1
CREATE TABLE assignment_transfers(
 id int IDENTITY PRIMARY KEY,
 old_id int NOT NULL UNIQUE REFERENCES staff_room_assignments(id),
 new_id int NOT NULL UNIQUE REFERENCES staff_room_assignments(id),
 actor int NOT NULL REFERENCES users(id),
 reason nvarchar(300) NOT NULL,
 changed_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME())
CREATE TABLE reconciliation_alerts(
 id int IDENTITY PRIMARY KEY, kind varchar(40) NOT NULL,
 target_id int NOT NULL, detected_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
 resolved_at datetime2 NULL, resolved_by int NULL REFERENCES users(id),resolution nvarchar(300))
CREATE UNIQUE INDEX ux_open_alert ON reconciliation_alerts(kind,target_id) WHERE resolved_at IS NULL
CREATE INDEX ix_nights_item ON room_nights(booking_item_id)
CREATE INDEX ix_stays_item ON guest_stays(item_id)
CREATE INDEX ix_history_actor ON booking_status_history(actor_id,changed_at)
CREATE INDEX ix_rate_day ON price_rules(room_type_id,start_date,end_date)
CREATE INDEX ix_pay_events ON payment_events(payment_id)
CREATE INDEX ix_users_otp ON auth_challenges(user_id,purpose,used_at)
CREATE TABLE auth_failures(subject_hash char(64) PRIMARY KEY,attempts int NOT NULL, until_at datetime2 NOT NULL)
CREATE TABLE action_keys(actor int NOT NULL REFERENCES users(id),token varchar(64) NOT NULL, action_hash char(64) NOT NULL, created_at datetime2 DEFAULT SYSUTCDATETIME(), PRIMARY KEY(actor,token))
