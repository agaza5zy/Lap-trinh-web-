-- VNHotel v1.0 | SQL Server 2022 design; initialize only a new empty DEV database.
-- Dates of stay are local dates; event timestamps are UTC.
SET XACT_ABORT ON;
BEGIN TRANSACTION;

CREATE TABLE dbo.Users (
 user_id bigint IDENTITY PRIMARY KEY,
 username nvarchar(64) COLLATE Latin1_General_100_CI_AS NOT NULL UNIQUE,
 email nvarchar(254) COLLATE Latin1_General_100_CI_AS NOT NULL UNIQUE,
 password_hash nvarchar(512) NULL,
 full_name nvarchar(160) NOT NULL,
 phone nvarchar(30) NULL,
 avatar_url nvarchar(500) NULL,
 status varchar(20) NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','ACTIVE','LOCKED','DISABLED')),
 email_verified_at datetime2 NULL,
 terms_accepted_at datetime2 NULL,
 created_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE TABLE dbo.Roles (
 role_id int IDENTITY PRIMARY KEY, role_code varchar(30) NOT NULL UNIQUE
);
CREATE TABLE dbo.Permissions (
 permission_id int IDENTITY PRIMARY KEY, permission_code varchar(60) NOT NULL UNIQUE
);
CREATE TABLE dbo.RolePermissions (
 role_id int NOT NULL REFERENCES dbo.Roles(role_id),
 permission_id int NOT NULL REFERENCES dbo.Permissions(permission_id),
 PRIMARY KEY(role_id,permission_id)
);
CREATE TABLE dbo.UserRoles (
 user_id bigint NOT NULL REFERENCES dbo.Users(user_id),
 role_id int NOT NULL REFERENCES dbo.Roles(role_id),
 PRIMARY KEY(user_id,role_id)
);
CREATE TABLE dbo.UserOAuthAccounts (
 oauth_id bigint IDENTITY PRIMARY KEY,
 user_id bigint NOT NULL REFERENCES dbo.Users(user_id),
 provider varchar(15) NOT NULL CHECK(provider IN ('GOOGLE','APPLE')),
 provider_subject nvarchar(255) COLLATE Latin1_General_100_BIN2 NOT NULL,
 provider_email nvarchar(254) NULL,
 created_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
 UNIQUE(provider,provider_subject)
);
CREATE TABLE dbo.UserSessions (
 session_id uniqueidentifier NOT NULL PRIMARY KEY DEFAULT NEWID(),
 user_id bigint NOT NULL REFERENCES dbo.Users(user_id),
 refresh_token_hash binary(32) NOT NULL UNIQUE,
 created_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
 expires_at datetime2 NOT NULL, revoked_at datetime2 NULL,
 CHECK(expires_at>created_at)
);
CREATE TABLE dbo.EmailVerificationOtps (
 otp_id bigint IDENTITY PRIMARY KEY,
 user_id bigint NOT NULL REFERENCES dbo.Users(user_id),
 purpose varchar(30) NOT NULL CHECK(purpose IN ('REGISTER','RESET','CHANGE_EMAIL')),
 target_email nvarchar(254) NOT NULL,
 otp_hash binary(32) NOT NULL,
 attempts tinyint NOT NULL DEFAULT 0 CHECK(attempts<=5),
 created_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
 expires_at datetime2 NOT NULL, consumed_at datetime2 NULL,
 CHECK(expires_at>created_at)
);
CREATE TABLE dbo.PasswordResetGrants (
 grant_id bigint IDENTITY PRIMARY KEY,
 user_id bigint NOT NULL REFERENCES dbo.Users(user_id),
 otp_id bigint NOT NULL UNIQUE REFERENCES dbo.EmailVerificationOtps(otp_id),
 grant_hash binary(32) NOT NULL UNIQUE,
 expires_at datetime2 NOT NULL, consumed_at datetime2 NULL
);
CREATE TABLE dbo.Hotels (
 hotel_id bigint IDENTITY PRIMARY KEY,
 slug varchar(100) NOT NULL UNIQUE,
 hotel_name nvarchar(200) NOT NULL,
 city nvarchar(100) NOT NULL, address nvarchar(350) NOT NULL,
 star_rating tinyint NULL CHECK(star_rating BETWEEN 1 AND 5),
 latitude decimal(9,6) NULL CHECK(latitude BETWEEN -90 AND 90),
 longitude decimal(9,6) NULL CHECK(longitude BETWEEN -180 AND 180),
 description nvarchar(max) NULL,
 timezone varchar(64) NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
 checkin_time time NOT NULL DEFAULT '14:00',
 checkout_time time NOT NULL DEFAULT '12:00',
 status varchar(20) NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','ACTIVE','SUSPENDED','ARCHIVED')),
 is_demo bit NOT NULL DEFAULT 1,
 created_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE TABLE dbo.HotelUsers (
 hotel_id bigint NOT NULL REFERENCES dbo.Hotels(hotel_id),
 user_id bigint NOT NULL REFERENCES dbo.Users(user_id),
 role_id int NOT NULL REFERENCES dbo.Roles(role_id),
 is_active bit NOT NULL DEFAULT 1,
 PRIMARY KEY(hotel_id,user_id,role_id)
);
CREATE TABLE dbo.HotelApplications (
 application_id bigint IDENTITY PRIMARY KEY,
 applicant_user_id bigint NOT NULL REFERENCES dbo.Users(user_id),
 hotel_id bigint NULL REFERENCES dbo.Hotels(hotel_id),
 proposed_name nvarchar(200) NOT NULL,
 city nvarchar(100) NOT NULL,
 address nvarchar(350) NOT NULL,
 evidence_url nvarchar(500) NULL,
 status varchar(20) NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','SUBMITTED','APPROVED','REJECTED')),
 submitted_at datetime2 NULL
);
CREATE TABLE dbo.HotelApprovalHistory (
 approval_id bigint IDENTITY PRIMARY KEY,
 application_id bigint NOT NULL REFERENCES dbo.HotelApplications(application_id),
 admin_user_id bigint NOT NULL REFERENCES dbo.Users(user_id),
 decision varchar(20) NOT NULL CHECK(decision IN ('APPROVED','REJECTED')),
 reason nvarchar(500) NULL, created_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE TABLE dbo.HotelImages (
 image_id bigint IDENTITY PRIMARY KEY,
 hotel_id bigint NOT NULL REFERENCES dbo.Hotels(hotel_id),
 image_url nvarchar(500) NOT NULL, alt_text nvarchar(200) NULL,
 display_order int NOT NULL DEFAULT 0 CHECK(display_order>=0)
);
CREATE TABLE dbo.Amenities (
 amenity_id int IDENTITY PRIMARY KEY,
 amenity_name nvarchar(100) NOT NULL UNIQUE
);
CREATE TABLE dbo.HotelAmenities (
 hotel_id bigint NOT NULL REFERENCES dbo.Hotels(hotel_id),
 amenity_id int NOT NULL REFERENCES dbo.Amenities(amenity_id),
 PRIMARY KEY(hotel_id,amenity_id)
);
CREATE TABLE dbo.RoomTypes (
 room_type_id bigint IDENTITY PRIMARY KEY,
 hotel_id bigint NOT NULL REFERENCES dbo.Hotels(hotel_id),
 type_code varchar(40) NOT NULL,
 room_type_name nvarchar(150) NOT NULL, description nvarchar(max) NULL,
 max_adults tinyint NOT NULL CHECK(max_adults>0),
 max_children tinyint NOT NULL DEFAULT 0,
 is_public bit NOT NULL,
 capacity int NOT NULL CHECK(capacity>=0),
 status varchar(20) NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','INACTIVE')),
 UNIQUE(hotel_id,type_code), UNIQUE(hotel_id,room_type_id),
 UNIQUE(room_type_id,is_public)
);
CREATE TABLE dbo.Rooms (
 room_id bigint IDENTITY PRIMARY KEY,
 hotel_id bigint NOT NULL,
 room_type_id bigint NOT NULL,
 room_code varchar(30) NOT NULL,
 operational_status varchar(20) NOT NULL CHECK(operational_status IN ('READY','OCCUPIED','CLEANING','MAINTENANCE','INTERNAL')),
 is_active bit NOT NULL DEFAULT 1,
 FOREIGN KEY(hotel_id,room_type_id) REFERENCES dbo.RoomTypes(hotel_id,room_type_id),
 UNIQUE(hotel_id,room_code), UNIQUE(hotel_id,room_type_id,room_id)
);
CREATE TABLE dbo.StaffRoomAssignments (
 staff_assignment_id bigint IDENTITY PRIMARY KEY,
 hotel_id bigint NOT NULL, room_type_id bigint NOT NULL, room_id bigint NOT NULL,
 staff_user_id bigint NOT NULL REFERENCES dbo.Users(user_id),
 is_public bit NOT NULL DEFAULT 0 CHECK(is_public=0),
 start_date date NOT NULL, end_date date NULL,
 FOREIGN KEY(hotel_id,room_type_id,room_id) REFERENCES dbo.Rooms(hotel_id,room_type_id,room_id),
 FOREIGN KEY(room_type_id,is_public) REFERENCES dbo.RoomTypes(room_type_id,is_public),
 CHECK(end_date IS NULL OR end_date>start_date)
);
CREATE TABLE dbo.RoomTypeImages (
 image_id bigint IDENTITY PRIMARY KEY,
 room_type_id bigint NOT NULL REFERENCES dbo.RoomTypes(room_type_id),
 image_url nvarchar(500) NOT NULL, alt_text nvarchar(200) NULL,
 display_order int NOT NULL DEFAULT 0
);
CREATE TABLE dbo.RoomAmenities (
 room_type_id bigint NOT NULL REFERENCES dbo.RoomTypes(room_type_id),
 amenity_id int NOT NULL REFERENCES dbo.Amenities(amenity_id),
 PRIMARY KEY(room_type_id,amenity_id)
);
CREATE TABLE dbo.CancellationPolicies (
 policy_id bigint IDENTITY PRIMARY KEY,
 hotel_id bigint NOT NULL REFERENCES dbo.Hotels(hotel_id),
 policy_name nvarchar(150) NOT NULL,
 free_cancel_hours int NOT NULL CHECK(free_cancel_hours>=0),
 late_refund_percent decimal(5,2) NOT NULL CHECK(late_refund_percent BETWEEN 0 AND 100),
 policy_text nvarchar(1000) NOT NULL,
 UNIQUE(hotel_id,policy_id)
);
CREATE TABLE dbo.RatePlans (
 rate_plan_id bigint IDENTITY PRIMARY KEY,
 hotel_id bigint NOT NULL REFERENCES dbo.Hotels(hotel_id),
 policy_id bigint NOT NULL, plan_name nvarchar(150) NOT NULL,
 meal_included bit NOT NULL DEFAULT 0,
 is_active bit NOT NULL DEFAULT 1,
 FOREIGN KEY(hotel_id,policy_id) REFERENCES dbo.CancellationPolicies(hotel_id,policy_id),
 UNIQUE(hotel_id,rate_plan_id)
);
CREATE TABLE dbo.RoomTypeRates (
 hotel_id bigint NOT NULL, room_type_id bigint NOT NULL, rate_plan_id bigint NOT NULL,
 stay_date date NOT NULL, price_per_night decimal(18,2) NOT NULL CHECK(price_per_night>0),
 is_public bit NOT NULL DEFAULT 1 CHECK(is_public=1),
 PRIMARY KEY(room_type_id,rate_plan_id,stay_date),
 FOREIGN KEY(hotel_id,room_type_id) REFERENCES dbo.RoomTypes(hotel_id,room_type_id),
 FOREIGN KEY(room_type_id,is_public) REFERENCES dbo.RoomTypes(room_type_id,is_public),
 FOREIGN KEY(hotel_id,rate_plan_id) REFERENCES dbo.RatePlans(hotel_id,rate_plan_id)
);
CREATE TABLE dbo.RoomTypeInventory (
 room_type_id bigint NOT NULL,
 stay_date date NOT NULL,
 is_public bit NOT NULL DEFAULT 1 CHECK(is_public=1),
 total_quantity int NOT NULL CHECK(total_quantity>=0),
 reserved_quantity int NOT NULL DEFAULT 0 CHECK(reserved_quantity>=0),
 sold_quantity int NOT NULL DEFAULT 0 CHECK(sold_quantity>=0),
 blocked_quantity int NOT NULL DEFAULT 0 CHECK(blocked_quantity>=0),
 updated_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
 PRIMARY KEY(room_type_id,stay_date),
 FOREIGN KEY(room_type_id,is_public) REFERENCES dbo.RoomTypes(room_type_id,is_public),
 CHECK(reserved_quantity+sold_quantity+blocked_quantity<=total_quantity)
);
CREATE TABLE dbo.RoomInventoryBlocks (
 block_id bigint IDENTITY PRIMARY KEY,
 room_type_id bigint NOT NULL, is_public bit NOT NULL DEFAULT 1 CHECK(is_public=1),
 start_date date NOT NULL, end_date date NOT NULL,
 quantity int NOT NULL CHECK(quantity>0), reason nvarchar(255) NOT NULL,
 created_by bigint NOT NULL REFERENCES dbo.Users(user_id),
 released_at datetime2 NULL,
 FOREIGN KEY(room_type_id,is_public) REFERENCES dbo.RoomTypes(room_type_id,is_public),
 CHECK(end_date>start_date)
);
CREATE TABLE dbo.Bookings (
 booking_id bigint IDENTITY PRIMARY KEY,
 booking_code varchar(40) NOT NULL UNIQUE,
 hotel_id bigint NOT NULL REFERENCES dbo.Hotels(hotel_id),
 user_id bigint NOT NULL REFERENCES dbo.Users(user_id),
 checkin_date date NOT NULL, checkout_date date NOT NULL,
 guest_count int NOT NULL CHECK(guest_count>0),
 subtotal decimal(18,2) NOT NULL CHECK(subtotal>=0),
 discount_amount decimal(18,2) NOT NULL DEFAULT 0 CHECK(discount_amount>=0),
 total_amount AS (subtotal-discount_amount) PERSISTED,
 currency char(3) NOT NULL DEFAULT 'VND' CHECK(currency='VND'),
 booking_status varchar(30) NOT NULL CHECK(booking_status IN ('PENDING_PAYMENT','CONFIRMED','CHECKED_IN','CHECKED_OUT','COMPLETED','CANCELLED','EXPIRED','NO_SHOW')),
 hold_expires_at datetime2 NOT NULL,
 special_request nvarchar(1000) NULL,
 client_request_id uniqueidentifier NOT NULL,
 request_fingerprint binary(32) NOT NULL,
 created_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
 UNIQUE(user_id,client_request_id), UNIQUE(hotel_id,booking_id),
 CHECK(checkout_date>checkin_date), CHECK(discount_amount<=subtotal)
);
CREATE TABLE dbo.BookingRooms (
 booking_room_id bigint IDENTITY PRIMARY KEY,
 hotel_id bigint NOT NULL, booking_id bigint NOT NULL,
 room_type_id bigint NOT NULL, rate_plan_id bigint NOT NULL,
 is_public bit NOT NULL DEFAULT 1 CHECK(is_public=1),
 quantity int NOT NULL CHECK(quantity>0),
 adults int NOT NULL CHECK(adults>0),
 children int NOT NULL DEFAULT 0 CHECK(children>=0),
 policy_snapshot nvarchar(1000) NOT NULL,
 free_cancel_hours_snapshot int NOT NULL CHECK(free_cancel_hours_snapshot>=0),
 late_refund_percent_snapshot decimal(5,2) NOT NULL CHECK(late_refund_percent_snapshot BETWEEN 0 AND 100),
 FOREIGN KEY(hotel_id,booking_id) REFERENCES dbo.Bookings(hotel_id,booking_id),
 FOREIGN KEY(hotel_id,room_type_id) REFERENCES dbo.RoomTypes(hotel_id,room_type_id),
 FOREIGN KEY(room_type_id,is_public) REFERENCES dbo.RoomTypes(room_type_id,is_public),
 FOREIGN KEY(hotel_id,rate_plan_id) REFERENCES dbo.RatePlans(hotel_id,rate_plan_id),
 UNIQUE(booking_id,room_type_id,rate_plan_id),
 UNIQUE(hotel_id,booking_id,room_type_id,booking_room_id)
);
CREATE TABLE dbo.BookingRoomNights (
 booking_room_id bigint NOT NULL REFERENCES dbo.BookingRooms(booking_room_id),
 stay_date date NOT NULL,
 price_per_night decimal(18,2) NOT NULL CHECK(price_per_night>0),
 PRIMARY KEY(booking_room_id,stay_date)
);
CREATE TABLE dbo.BookingGuests (
 guest_id bigint IDENTITY PRIMARY KEY,
 booking_id bigint NOT NULL REFERENCES dbo.Bookings(booking_id),
 full_name nvarchar(160) NOT NULL, contact_email nvarchar(254) NULL,
 contact_phone nvarchar(30) NULL, is_primary bit NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX UX_BookingGuests_primary ON dbo.BookingGuests(booking_id) WHERE is_primary=1;
CREATE TABLE dbo.BookingStatusHistory (
 history_id bigint IDENTITY PRIMARY KEY, booking_id bigint NOT NULL REFERENCES dbo.Bookings(booking_id),
 old_status varchar(30) NULL, new_status varchar(30) NOT NULL,
 changed_by bigint NULL REFERENCES dbo.Users(user_id),
 reason nvarchar(500) NULL, created_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE TABLE dbo.CancellationRequests (
 cancellation_id bigint IDENTITY PRIMARY KEY,
 booking_id bigint NOT NULL REFERENCES dbo.Bookings(booking_id),
 requested_by bigint NOT NULL REFERENCES dbo.Users(user_id),
 reason nvarchar(500) NULL,
 status varchar(20) NOT NULL CHECK(status IN ('REQUESTED','APPROVED','REJECTED')),
 refund_quote decimal(18,2) NOT NULL CHECK(refund_quote>=0),
 resolved_at datetime2 NULL, created_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE TABLE dbo.Stays (
 stay_id bigint IDENTITY PRIMARY KEY,
 hotel_id bigint NOT NULL, booking_id bigint NOT NULL UNIQUE,
 checked_in_at datetime2 NULL, checked_out_at datetime2 NULL,
 checkin_by bigint NULL REFERENCES dbo.Users(user_id),
 checkout_by bigint NULL REFERENCES dbo.Users(user_id),
 FOREIGN KEY(hotel_id,booking_id) REFERENCES dbo.Bookings(hotel_id,booking_id),
 UNIQUE(hotel_id,booking_id,stay_id),
 CHECK(checked_out_at IS NULL OR (checked_in_at IS NOT NULL AND checked_out_at>=checked_in_at))
);
CREATE TABLE dbo.RoomAssignments (
 assignment_id bigint IDENTITY PRIMARY KEY,
 hotel_id bigint NOT NULL, room_type_id bigint NOT NULL,
 booking_id bigint NOT NULL, booking_room_id bigint NOT NULL, room_id bigint NOT NULL,
 stay_id bigint NOT NULL, start_date date NOT NULL, end_date date NOT NULL,
 released_at datetime2 NULL,
 FOREIGN KEY(hotel_id,room_type_id,room_id) REFERENCES dbo.Rooms(hotel_id,room_type_id,room_id),
 FOREIGN KEY(hotel_id,booking_id,room_type_id,booking_room_id) REFERENCES dbo.BookingRooms(hotel_id,booking_id,room_type_id,booking_room_id),
 FOREIGN KEY(hotel_id,booking_id,stay_id) REFERENCES dbo.Stays(hotel_id,booking_id,stay_id),
 CHECK(end_date>start_date)
);
CREATE TABLE dbo.StayIncidents (
 incident_id bigint IDENTITY PRIMARY KEY,
 stay_id bigint NOT NULL REFERENCES dbo.Stays(stay_id),
 reported_by bigint NOT NULL REFERENCES dbo.Users(user_id),
 description nvarchar(1000) NOT NULL, created_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE TABLE dbo.Payments (
 payment_id bigint IDENTITY PRIMARY KEY,
 booking_id bigint NOT NULL REFERENCES dbo.Bookings(booking_id),
 payment_code varchar(50) NOT NULL UNIQUE,
 provider varchar(20) NOT NULL CHECK(provider IN ('VNPAY','MOMO','ZALOPAY','QR','MOCK')),
 amount decimal(18,2) NOT NULL CHECK(amount>=0),
 currency char(3) NOT NULL DEFAULT 'VND' CHECK(currency='VND'),
 payment_status varchar(20) NOT NULL DEFAULT 'PENDING' CHECK(payment_status IN ('PENDING','SUCCEEDED','FAILED','REVIEW')),
 gateway_transaction_id nvarchar(255) NULL,
 paid_at datetime2 NULL, is_sandbox bit NOT NULL DEFAULT 1 CHECK(is_sandbox=1),
 created_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE UNIQUE INDEX UX_Payment_gateway_txn ON dbo.Payments(provider,gateway_transaction_id) WHERE gateway_transaction_id IS NOT NULL;
CREATE TABLE dbo.PaymentWebhookEvents (
 event_id bigint IDENTITY PRIMARY KEY,
 payment_id bigint NOT NULL REFERENCES dbo.Payments(payment_id),
 provider varchar(20) NOT NULL,
 gateway_event_id nvarchar(255) NOT NULL,
 event_type varchar(30) NOT NULL, payload_digest binary(32) NOT NULL,
 signature_verified bit NOT NULL CHECK(signature_verified=1),
 result varchar(30) NOT NULL,
 created_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
 UNIQUE(provider,gateway_event_id)
);
CREATE TABLE dbo.Refunds (
 refund_id bigint IDENTITY PRIMARY KEY,
 payment_id bigint NOT NULL REFERENCES dbo.Payments(payment_id),
 refund_code varchar(50) NOT NULL UNIQUE,
 amount decimal(18,2) NOT NULL CHECK(amount>0),
 reason nvarchar(500) NOT NULL,
 refund_status varchar(20) NOT NULL CHECK(refund_status IN ('REQUESTED','PROCESSING','SUCCEEDED','FAILED')),
 gateway_refund_id nvarchar(255) NULL,
 created_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME(), completed_at datetime2 NULL
);
CREATE TABLE dbo.Promotions (
 promotion_id bigint IDENTITY PRIMARY KEY,
 hotel_id bigint NULL REFERENCES dbo.Hotels(hotel_id),
 promotion_code varchar(40) NOT NULL UNIQUE,
 discount_type varchar(12) NOT NULL CHECK(discount_type IN ('FIXED','PERCENT')),
 discount_value decimal(18,2) NOT NULL CHECK(discount_value>0),
 minimum_order decimal(18,2) NOT NULL DEFAULT 0 CHECK(minimum_order>=0),
 maximum_discount decimal(18,2) NULL CHECK(maximum_discount>=0),
 starts_at datetime2 NOT NULL, ends_at datetime2 NOT NULL,
 usage_limit int NULL CHECK(usage_limit>0), is_active bit NOT NULL DEFAULT 1,
 CHECK(ends_at>starts_at), CHECK(discount_type<>'PERCENT' OR discount_value<=100)
);
CREATE TABLE dbo.PromotionUsages (
 promotion_id bigint NOT NULL REFERENCES dbo.Promotions(promotion_id),
 booking_id bigint NOT NULL UNIQUE REFERENCES dbo.Bookings(booking_id),
 discount_amount decimal(18,2) NOT NULL CHECK(discount_amount>=0),
 created_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
 PRIMARY KEY(promotion_id,booking_id)
);
CREATE TABLE dbo.Reviews (
 review_id bigint IDENTITY PRIMARY KEY,
 booking_id bigint NOT NULL UNIQUE REFERENCES dbo.Bookings(booking_id),
 rating tinyint NOT NULL CHECK(rating BETWEEN 1 AND 5),
 comment nvarchar(2000) NULL, status varchar(20) NOT NULL DEFAULT 'PUBLISHED' CHECK(status IN ('PUBLISHED','HIDDEN','PENDING')),
 created_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE TABLE dbo.ReviewReports (
 report_id bigint IDENTITY PRIMARY KEY,
 review_id bigint NOT NULL REFERENCES dbo.Reviews(review_id),
 reporter_id bigint NOT NULL REFERENCES dbo.Users(user_id),
 reason nvarchar(500) NOT NULL, created_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
 UNIQUE(review_id,reporter_id)
);
CREATE TABLE dbo.Favorites (
 user_id bigint NOT NULL REFERENCES dbo.Users(user_id),
 hotel_id bigint NOT NULL REFERENCES dbo.Hotels(hotel_id),
 PRIMARY KEY(user_id,hotel_id)
);
CREATE TABLE dbo.Notifications (
 notification_id bigint IDENTITY PRIMARY KEY,
 user_id bigint NOT NULL REFERENCES dbo.Users(user_id),
 title nvarchar(200) NOT NULL, message nvarchar(1000) NOT NULL,
 read_at datetime2 NULL, created_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE TABLE dbo.OutboxMessages (
 message_id bigint IDENTITY PRIMARY KEY,
 event_key varchar(100) NOT NULL UNIQUE,
 event_type varchar(60) NOT NULL,
 entity_id bigint NOT NULL,
 created_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
 processed_at datetime2 NULL, attempts int NOT NULL DEFAULT 0
);
CREATE TABLE dbo.EmailLogs (
 email_log_id bigint IDENTITY PRIMARY KEY,
 message_id bigint NULL REFERENCES dbo.OutboxMessages(message_id),
 user_id bigint NOT NULL REFERENCES dbo.Users(user_id),
 template_code varchar(60) NOT NULL, status varchar(20) NOT NULL,
 created_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE TABLE dbo.AuditLogs (
 log_id bigint IDENTITY PRIMARY KEY, user_id bigint NULL REFERENCES dbo.Users(user_id),
 hotel_id bigint NULL REFERENCES dbo.Hotels(hotel_id),
 action varchar(80) NOT NULL, entity_type varchar(50) NOT NULL, entity_id nvarchar(100) NOT NULL,
 details_redacted nvarchar(2000) NULL,
 created_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME()
);

CREATE INDEX IX_Hotels_search ON dbo.Hotels(city,status);
CREATE INDEX IX_HotelUsers_user ON dbo.HotelUsers(user_id,is_active);
CREATE INDEX IX_RoomTypes_hotel ON dbo.RoomTypes(hotel_id,is_public,status);
CREATE INDEX IX_Bookings_user ON dbo.Bookings(user_id,created_at DESC);
CREATE INDEX IX_Bookings_expiry ON dbo.Bookings(booking_status,hold_expires_at);
CREATE INDEX IX_Bookings_hotel ON dbo.Bookings(hotel_id,checkin_date,checkout_date);
CREATE INDEX IX_Payments_booking ON dbo.Payments(booking_id,payment_status);
CREATE INDEX IX_RoomAssignments_overlap ON dbo.RoomAssignments(room_id,start_date,end_date) INCLUDE(released_at);
CREATE INDEX IX_StaffAssignments_overlap ON dbo.StaffRoomAssignments(room_id,start_date,end_date);
CREATE INDEX IX_Otp_user ON dbo.EmailVerificationOtps(user_id,purpose,created_at DESC);
CREATE INDEX IX_Outbox_pending ON dbo.OutboxMessages(processed_at,created_at);
COMMIT;
