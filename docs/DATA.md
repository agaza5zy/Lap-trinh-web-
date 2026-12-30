# Từ điển dữ liệu SQL Server

Trích từ metadata sau migration 006. Chỉ liệt kê cấu trúc, không chứa dữ liệu người dùng. Tiền VNĐ, thời điểm sự kiện UTC. Ngày lưu trú theo lịch Việt Nam. Xem file migration tương ứng để biết chỉ mục lọc và ràng buộc CHECK.

## action_keys

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| actor | int | Không | PK · FK → users.id |  |
| token | varchar(64) | Không | PK |  |
| action_hash | char(64) | Không |  |  |
| created_at | datetime2 | Có |  | (sysutcdatetime()) |

## assignment_transfers

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| old_id | int | Không | FK → staff_room_assignments.id |  |
| new_id | int | Không | FK → staff_room_assignments.id |  |
| actor | int | Không | FK → users.id |  |
| reason | nvarchar(300) | Không |  |  |
| changed_at | datetime2 | Không |  | (sysutcdatetime()) |

## audit_logs

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | bigint | Không | PK · IDENTITY |  |
| actor_id | int | Có |  |  |
| action | varchar(60) | Không |  |  |
| target_type | varchar(40) | Có |  |  |
| target_id | varchar(40) | Có |  |  |
| result | varchar(10) | Không |  |  |
| correlation_id | varchar(40) | Không |  |  |
| metadata | nvarchar(max) | Có |  |  |
| created_at | datetime2 | Không |  | (sysutcdatetime()) |

## auth_challenges

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| user_id | int | Không | FK → users.id |  |
| purpose | varchar(20) | Không |  |  |
| otp_hmac | char(64) | Không |  |  |
| expires_at | datetime2 | Không |  |  |
| attempts | int | Không |  | ((0)) |
| used_at | datetime2 | Có |  |  |
| created_at | datetime2 | Không |  | (sysutcdatetime()) |
| destination | nvarchar(254) | Có |  |  |

## auth_failures

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| subject_hash | char(64) | Không | PK |  |
| attempts | int | Không |  |  |
| until_at | datetime2 | Không |  |  |

## booking_changes

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| booking_id | int | Có | FK → bookings.id |  |
| old_start | date | Có |  |  |
| old_end | date | Có |  |  |
| old_total | decimal(19,0) | Có |  |  |
| old_rates | nvarchar(max) | Có |  |  |
| actor | int | Có | FK → users.id |  |
| reason | nvarchar(300) | Có |  |  |
| created_at | datetime2 | Có |  | (sysutcdatetime()) |

## booking_items

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| booking_id | int | Không | FK → bookings.id |  |
| room_id | int | Không | FK → rooms.id |  |
| room_type_id | int | Không | FK → room_types.id |  |

## booking_nightly_rates

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| booking_item_id | int | Không | PK · FK → booking_items.id |  |
| stay_date | date | Không | PK |  |
| unit_price | decimal(19,0) | Không |  |  |

## booking_services

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| booking_id | int | Không | FK → bookings.id |  |
| service_id | int | Không | FK → services.id |  |
| quantity | int | Không |  |  |
| unit_price | decimal(19,0) | Không |  |  |
| created_by | int | Không | FK → users.id |  |

## booking_status_history

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| booking_id | int | Không | FK → bookings.id |  |
| from_status | varchar(20) | Có |  |  |
| to_status | varchar(20) | Không |  |  |
| actor_id | int | Có | FK → users.id |  |
| reason | nvarchar(300) | Có |  |  |
| changed_at | datetime2 | Không |  | (sysutcdatetime()) |

## bookings

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| code | varchar(16) | Không |  |  |
| user_id | int | Có | FK → users.id |  |
| guest_name | nvarchar(100) | Không |  |  |
| guest_phone | varchar(20) | Không |  |  |
| guest_email | nvarchar(254) | Có |  |  |
| note | nvarchar(500) | Có |  |  |
| source | varchar(10) | Không |  |  |
| check_in | date | Không |  |  |
| check_out | date | Không |  |  |
| guest_count | int | Không |  |  |
| status | varchar(20) | Không |  |  |
| expires_at | datetime2 | Có |  |  |
| subtotal | decimal(19,0) | Không |  |  |
| discount | decimal(19,0) | Không |  | ((0)) |
| total | decimal(19,0) | Không |  |  |
| policy_snapshot | nvarchar(max) | Không |  |  |
| idempotency_key | varchar(64) | Không |  |  |
| created_by | int | Không | FK → users.id |  |
| created_at | datetime2 | Không |  | (sysutcdatetime()) |
| row_ver | timestamp | Không |  |  |
| payload_hash | char(64) | Có |  |  |
| voucher | varchar(30) | Có |  |  |

## cash_movements

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| shift_id | int | Có | FK → shifts.id |  |
| payment_id | int | Có | FK → payments.id |  |
| amount | bigint | Có |  |  |
| reason | nvarchar(300) | Có |  |  |
| created_at | datetime2 | Có |  | (sysutcdatetime()) |

## command_receipts

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| actor | int | Không | PK · FK → users.id |  |
| token | varchar(64) | Không | PK |  |
| digest | char(64) | Có |  |  |
| result | nvarchar(max) | Có |  |  |

## consents

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| user_id | int | Không | FK → users.id |  |
| consent_type | varchar(30) | Không |  |  |
| policy_version | varchar(20) | Không |  |  |
| accepted_at | datetime2 | Không |  |  |
| withdrawn_at | datetime2 | Có |  |  |

## guest_stays

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| item_id | int | Có | FK → booking_items.id |  |
| guest_name | nvarchar(100) | Có |  |  |
| verified_by | int | Có | FK → users.id |  |
| arrived | datetime2 | Có |  | (sysutcdatetime()) |
| departed | datetime2 | Có |  |  |

## hotel_settings

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| setting_key | varchar(60) | Không | PK |  |
| value | nvarchar(max) | Không |  |  |
| version | int | Không |  | ((1)) |
| updated_by | int | Có | FK → users.id |  |

## housekeeping_tasks

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| room_id | int | Có | FK → rooms.id |  |
| assigned_to | int | Có | FK → users.id |  |
| status | varchar(16) | Có |  |  |
| note | nvarchar(300) | Có |  |  |
| started_at | datetime2 | Có |  | (sysutcdatetime()) |
| completed_at | datetime2 | Có |  |  |

## notifications_outbox

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| template | varchar(40) | Không |  |  |
| recipient | nvarchar(254) | Không |  |  |
| payload | nvarchar(max) | Không |  |  |
| dedup_key | varchar(128) | Không |  |  |
| status | varchar(10) | Không |  | ('PENDING') |
| attempts | int | Không |  | ((0)) |
| next_retry_at | datetime2 | Có |  |  |
| lease_until | datetime2 | Có |  |  |

## oauth_identities

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| user_id | int | Không | FK → users.id |  |
| provider | varchar(10) | Không |  |  |
| provider_subject | nvarchar(255) | Không |  |  |

## oauth_states

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| state_hash | char(64) | Không | PK |  |
| browser_hash | char(64) | Có |  |  |
| nonce | varchar(100) | Có |  |  |
| verifier | varchar(100) | Có |  |  |
| expires | datetime2 | Có |  |  |
| link_id | int | Có | FK → users.id |  |

## payment_events

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| provider | varchar(10) | Không |  |  |
| event_key | varchar(128) | Không |  |  |
| payment_id | int | Có | FK → payments.id |  |
| payload | nvarchar(max) | Không |  |  |
| received_at | datetime2 | Không |  | (sysutcdatetime()) |
| processing_status | varchar(20) | Không |  |  |

## payments

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| booking_id | int | Không | FK → bookings.id |  |
| provider | varchar(10) | Không |  |  |
| amount | decimal(19,0) | Không |  |  |
| provider_ref | varchar(64) | Không |  |  |
| idempotency_key | varchar(64) | Không |  |  |
| status | varchar(10) | Không |  |  |
| paid_at | datetime2 | Có |  |  |
| created_by | int | Có | FK → users.id |  |
| created_at | datetime2 | Không |  | (sysutcdatetime()) |
| method | varchar(20) | Không |  | ('BANK_QR') |
| currency | char(3) | Không |  | ('VND') |
| is_simulated | bit | Không |  | ((1)) |
| expires_at | datetime2 | Có |  |  |
| updated_at | datetime2 | Có |  | (sysutcdatetime()) |
| failure_reason | varchar(40) | Có |  |  |

## price_rules

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| room_type_id | int | Không | FK → room_types.id |  |
| start_date | date | Không |  |  |
| end_date | date | Không |  |  |
| kind | varchar(10) | Không |  |  |
| price | decimal(19,0) | Không |  |  |
| is_active | bit | Không |  | ((1)) |

## privacy_requests

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| user_id | int | Có | FK → users.id |  |
| kind | varchar(20) | Có |  |  |
| created_at | datetime2 | Có |  | (sysutcdatetime()) |
| processed_at | datetime2 | Có |  |  |
| decision | nvarchar(300) | Có |  |  |
| processed_by | int | Có | FK → users.id |  |

## reconciliation_alerts

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| kind | varchar(40) | Không |  |  |
| target_id | int | Không |  |  |
| detected_at | datetime2 | Không |  | (sysutcdatetime()) |
| resolved_at | datetime2 | Có |  |  |
| resolved_by | int | Có | FK → users.id |  |
| resolution | nvarchar(300) | Có |  |  |

## refunds

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| payment_id | int | Không | FK → payments.id |  |
| amount | decimal(19,0) | Không |  |  |
| reason | nvarchar(300) | Không |  |  |
| status | varchar(12) | Không |  |  |
| requested_by | int | Có | FK → users.id |  |
| approved_by | int | Có | FK → users.id |  |
| provider_ref | varchar(64) | Có |  |  |
| idempotency_key | varchar(64) | Không |  |  |
| refunded_at | datetime2 | Có |  |  |
| decision | nvarchar(300) | Có |  |  |
| created_at | datetime2 | Có |  | (sysutcdatetime()) |

## resets

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| digest | char(64) | Không | PK |  |
| user_id | int | Có | FK → users.id |  |
| expires | datetime2 | Không |  |  |

## reviews

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| booking_id | int | Không | PK · FK → bookings.id |  |
| rating | int | Có |  |  |
| comment | nvarchar(500) | Có |  |  |
| hidden | bit | Có |  | ((0)) |
| reason | nvarchar(300) | Có |  |  |
| reply | nvarchar(500) | Có |  |  |
| created_at | datetime2 | Có |  | (sysutcdatetime()) |

## room_blocks

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| room_id | int | Không | FK → rooms.id |  |
| start_date | date | Không |  |  |
| end_date | date | Không |  |  |
| reason | nvarchar(300) | Không |  |  |
| status | varchar(10) | Không |  | ('ACTIVE') |
| created_by | int | Không | FK → users.id |  |
| ended_at | datetime2 | Có |  |  |

## room_images

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| room_type_id | int | Không | FK → room_types.id |  |
| url | nvarchar(500) | Không |  |  |
| alt | nvarchar(200) | Không |  |  |
| sort_order | int | Không |  | ((0)) |

## room_nights

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| room_id | int | Không | PK · FK → rooms.id |  |
| stay_date | date | Không | PK |  |
| booking_item_id | int | Không | FK → booking_items.id |  |

## room_types

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| code | varchar(20) | Không |  |  |
| name | nvarchar(100) | Không |  |  |
| capacity | int | Không |  |  |
| base_price | decimal(19,0) | Không |  |  |
| description | nvarchar(2000) | Có |  |  |
| amenities | nvarchar(2000) | Có |  |  |
| is_sellable | bit | Không |  |  |
| is_active | bit | Không |  | ((1)) |

## rooms

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| room_type_id | int | Không | FK → room_types.id |  |
| room_number | varchar(10) | Không |  |  |
| floor | int | Không |  |  |
| operational_status | varchar(20) | Không |  | ('ACTIVE') |
| housekeeping_status | varchar(10) | Không |  | ('CLEAN') |
| row_ver | timestamp | Không |  |  |

## schema_migrations

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| version | varchar(100) | Không | PK |  |
| digest | char(64) | Không |  |  |
| applied_at | datetime2 | Có |  | (sysutcdatetime()) |

## services

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| name | nvarchar(100) | Không |  |  |
| price | decimal(19,0) | Không |  |  |
| is_active | bit | Không |  | ((1)) |

## sessions

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| user_id | int | Không | FK → users.id |  |
| token_hash | char(64) | Không |  |  |
| expires_at | datetime2 | Không |  |  |
| last_seen_at | datetime2 | Không |  |  |
| revoked_at | datetime2 | Có |  |  |
| authenticated_at | datetime2 | Có |  |  |

## settings_history

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| version | int | Không | PK |  |
| policy | nvarchar(max) | Có |  |  |
| actor | int | Có | FK → users.id |  |
| created_at | datetime2 | Có |  | (sysutcdatetime()) |

## shifts

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| staff_id | int | Có | FK → users.id |  |
| opened_at | datetime2 | Có |  | (sysutcdatetime()) |
| closed_at | datetime2 | Có |  |  |
| opening | bigint | Có |  |  |
| counted | bigint | Có |  |  |
| variance | bigint | Có |  |  |
| note | nvarchar(300) | Có |  |  |
| opening_note | nvarchar(300) | Có |  |  |

## staff_room_assignments

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| room_id | int | Có | FK → rooms.id |  |
| staff_id | int | Có | FK → users.id |  |
| start_date | date | Có |  |  |
| end_date | date | Có |  |  |
| status | varchar(12) | Có |  | ('ACTIVE') |

## supply_history

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| room_id | int | Không | PK · FK → rooms.id |  |
| effective_on | date | Không | PK |  |
| available | bit | Không |  |  |
| changed_by | int | Có | FK → users.id |  |
| changed_at | datetime2 | Không |  | (sysutcdatetime()) |

## user_roles

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| user_id | int | Không | PK · FK → users.id |  |
| role | varchar(20) | Không | PK |  |

## users

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| id | int | Không | PK · IDENTITY |  |
| username | nvarchar(30) | Có |  |  |
| email | nvarchar(254) | Không |  |  |
| password_hash | nvarchar(255) | Có |  |  |
| full_name | nvarchar(100) | Không |  |  |
| phone | varchar(20) | Có |  |  |
| birth_date | date | Có |  |  |
| email_verified_at | datetime2 | Có |  |  |
| status | varchar(10) | Không |  | ('ACTIVE') |
| created_at | datetime2 | Không |  | (sysutcdatetime()) |

## vouchers

| Cột | Kiểu | Cho NULL | Khóa | Mặc định |
|---|---|---|---|---|
| code | varchar(30) | Không | PK |  |
| percent_off | int | Có |  |  |
| max_discount | bigint | Có |  |  |
| min_total | bigint | Có |  |  |
| usage_limit | int | Có |  |  |
| starts | date | Có |  |  |
| ends | date | Có |  |  |
| type_id | int | Có | FK → room_types.id |  |
| active | bit | Có |  | ((1)) |
