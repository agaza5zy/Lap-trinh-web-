-- Local demo schema, generated from SQL Server design.
CREATE TABLE Users (
 user_id INTEGER PRIMARY KEY AUTOINCREMENT,
 username TEXT COLLATE NOCASE NOT NULL UNIQUE,
 email TEXT COLLATE NOCASE NOT NULL UNIQUE,
 password_hash TEXT NULL,
 full_name TEXT NOT NULL,
 phone TEXT NULL,
 avatar_url TEXT NULL,
 status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','ACTIVE','LOCKED','DISABLED')),
 email_verified_at TEXT NULL,
 terms_accepted_at TEXT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE Roles (
 role_id INTEGER PRIMARY KEY AUTOINCREMENT, role_code TEXT NOT NULL UNIQUE
);
CREATE TABLE Permissions (
 permission_id INTEGER PRIMARY KEY AUTOINCREMENT, permission_code TEXT NOT NULL UNIQUE
);
CREATE TABLE RolePermissions (
 role_id INTEGER NOT NULL REFERENCES Roles(role_id),
 permission_id INTEGER NOT NULL REFERENCES Permissions(permission_id),
 PRIMARY KEY(role_id,permission_id)
);
CREATE TABLE UserRoles (
 user_id INTEGER NOT NULL REFERENCES Users(user_id),
 role_id INTEGER NOT NULL REFERENCES Roles(role_id),
 PRIMARY KEY(user_id,role_id)
);
CREATE TABLE UserOAuthAccounts (
 oauth_id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL REFERENCES Users(user_id),
 provider TEXT NOT NULL CHECK(provider IN ('GOOGLE','APPLE')),
 provider_subject TEXT COLLATE BINARY NOT NULL,
 provider_email TEXT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(provider,provider_subject)
);
CREATE TABLE UserSessions (
 session_id TEXT NOT NULL PRIMARY KEY ,
 user_id INTEGER NOT NULL REFERENCES Users(user_id),
 refresh_token_hash BLOB NOT NULL UNIQUE,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 expires_at TEXT NOT NULL, revoked_at TEXT NULL,
 CHECK(expires_at>created_at)
);
CREATE TABLE EmailVerificationOtps (
 otp_id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL REFERENCES Users(user_id),
 purpose TEXT NOT NULL CHECK(purpose IN ('REGISTER','RESET','CHANGE_EMAIL')),
 target_email TEXT NOT NULL,
 otp_hash BLOB NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts<=5),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 expires_at TEXT NOT NULL, consumed_at TEXT NULL,
 CHECK(expires_at>created_at)
);
CREATE TABLE PasswordResetGrants (
 grant_id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL REFERENCES Users(user_id),
 otp_id INTEGER NOT NULL UNIQUE REFERENCES EmailVerificationOtps(otp_id),
 grant_hash BLOB NOT NULL UNIQUE,
 expires_at TEXT NOT NULL, consumed_at TEXT NULL
);
CREATE TABLE Hotels (
 hotel_id INTEGER PRIMARY KEY AUTOINCREMENT,
 slug TEXT NOT NULL UNIQUE,
 hotel_name TEXT NOT NULL,
 city TEXT NOT NULL, address TEXT NOT NULL,
 star_rating INTEGER NULL CHECK(star_rating BETWEEN 1 AND 5),
 latitude NUMERIC NULL CHECK(latitude BETWEEN -90 AND 90),
 longitude NUMERIC NULL CHECK(longitude BETWEEN -180 AND 180),
 description TEXT NULL,
 timezone TEXT NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
 checkin_time TEXT NOT NULL DEFAULT '14:00',
 checkout_time TEXT NOT NULL DEFAULT '12:00',
 status TEXT NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','ACTIVE','SUSPENDED','ARCHIVED')),
 is_demo INTEGER NOT NULL DEFAULT 1,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE HotelUsers (
 hotel_id INTEGER NOT NULL REFERENCES Hotels(hotel_id),
 user_id INTEGER NOT NULL REFERENCES Users(user_id),
 role_id INTEGER NOT NULL REFERENCES Roles(role_id),
 is_active INTEGER NOT NULL DEFAULT 1,
 PRIMARY KEY(hotel_id,user_id,role_id)
);
CREATE TABLE HotelApplications (
 application_id INTEGER PRIMARY KEY AUTOINCREMENT,
 applicant_user_id INTEGER NOT NULL REFERENCES Users(user_id),
 hotel_id INTEGER NULL REFERENCES Hotels(hotel_id),
 proposed_name TEXT NOT NULL,
 city TEXT NOT NULL,
 address TEXT NOT NULL,
 evidence_url TEXT NULL,
 status TEXT NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','SUBMITTED','APPROVED','REJECTED')),
 submitted_at TEXT NULL
);
CREATE TABLE HotelApprovalHistory (
 approval_id INTEGER PRIMARY KEY AUTOINCREMENT,
 application_id INTEGER NOT NULL REFERENCES HotelApplications(application_id),
 admin_user_id INTEGER NOT NULL REFERENCES Users(user_id),
 decision TEXT NOT NULL CHECK(decision IN ('APPROVED','REJECTED')),
 reason TEXT NULL, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE HotelImages (
 image_id INTEGER PRIMARY KEY AUTOINCREMENT,
 hotel_id INTEGER NOT NULL REFERENCES Hotels(hotel_id),
 image_url TEXT NOT NULL, alt_text TEXT NULL,
 display_order INTEGER NOT NULL DEFAULT 0 CHECK(display_order>=0)
);
CREATE TABLE Amenities (
 amenity_id INTEGER PRIMARY KEY AUTOINCREMENT,
 amenity_name TEXT NOT NULL UNIQUE
);
CREATE TABLE HotelAmenities (
 hotel_id INTEGER NOT NULL REFERENCES Hotels(hotel_id),
 amenity_id INTEGER NOT NULL REFERENCES Amenities(amenity_id),
 PRIMARY KEY(hotel_id,amenity_id)
);
CREATE TABLE RoomTypes (
 room_type_id INTEGER PRIMARY KEY AUTOINCREMENT,
 hotel_id INTEGER NOT NULL REFERENCES Hotels(hotel_id),
 type_code TEXT NOT NULL,
 room_type_name TEXT NOT NULL, description TEXT NULL,
 max_adults INTEGER NOT NULL CHECK(max_adults>0),
 max_children INTEGER NOT NULL DEFAULT 0,
 is_public INTEGER NOT NULL,
 capacity INTEGER NOT NULL CHECK(capacity>=0),
 status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','INACTIVE')),
 UNIQUE(hotel_id,type_code), UNIQUE(hotel_id,room_type_id),
 UNIQUE(room_type_id,is_public)
);
CREATE TABLE Rooms (
 room_id INTEGER PRIMARY KEY AUTOINCREMENT,
 hotel_id INTEGER NOT NULL,
 room_type_id INTEGER NOT NULL,
 room_code TEXT NOT NULL,
 operational_status TEXT NOT NULL CHECK(operational_status IN ('READY','OCCUPIED','CLEANING','MAINTENANCE','INTERNAL')),
 is_active INTEGER NOT NULL DEFAULT 1,
 FOREIGN KEY(hotel_id,room_type_id) REFERENCES RoomTypes(hotel_id,room_type_id),
 UNIQUE(hotel_id,room_code), UNIQUE(hotel_id,room_type_id,room_id)
);
CREATE TABLE StaffRoomAssignments (
 staff_assignment_id INTEGER PRIMARY KEY AUTOINCREMENT,
 hotel_id INTEGER NOT NULL, room_type_id INTEGER NOT NULL, room_id INTEGER NOT NULL,
 staff_user_id INTEGER NOT NULL REFERENCES Users(user_id),
 is_public INTEGER NOT NULL DEFAULT 0 CHECK(is_public=0),
 start_date TEXT NOT NULL, end_date TEXT NULL,
 FOREIGN KEY(hotel_id,room_type_id,room_id) REFERENCES Rooms(hotel_id,room_type_id,room_id),
 FOREIGN KEY(room_type_id,is_public) REFERENCES RoomTypes(room_type_id,is_public),
 CHECK(end_date IS NULL OR end_date>start_date)
);
CREATE TABLE RoomTypeImages (
 image_id INTEGER PRIMARY KEY AUTOINCREMENT,
 room_type_id INTEGER NOT NULL REFERENCES RoomTypes(room_type_id),
 image_url TEXT NOT NULL, alt_text TEXT NULL,
 display_order INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE RoomAmenities (
 room_type_id INTEGER NOT NULL REFERENCES RoomTypes(room_type_id),
 amenity_id INTEGER NOT NULL REFERENCES Amenities(amenity_id),
 PRIMARY KEY(room_type_id,amenity_id)
);
CREATE TABLE CancellationPolicies (
 policy_id INTEGER PRIMARY KEY AUTOINCREMENT,
 hotel_id INTEGER NOT NULL REFERENCES Hotels(hotel_id),
 policy_name TEXT NOT NULL,
 free_cancel_hours INTEGER NOT NULL CHECK(free_cancel_hours>=0),
 late_refund_percent NUMERIC NOT NULL CHECK(late_refund_percent BETWEEN 0 AND 100),
 policy_text TEXT NOT NULL,
 UNIQUE(hotel_id,policy_id)
);
CREATE TABLE RatePlans (
 rate_plan_id INTEGER PRIMARY KEY AUTOINCREMENT,
 hotel_id INTEGER NOT NULL REFERENCES Hotels(hotel_id),
 policy_id INTEGER NOT NULL, plan_name TEXT NOT NULL,
 meal_included INTEGER NOT NULL DEFAULT 0,
 is_active INTEGER NOT NULL DEFAULT 1,
 FOREIGN KEY(hotel_id,policy_id) REFERENCES CancellationPolicies(hotel_id,policy_id),
 UNIQUE(hotel_id,rate_plan_id)
);
CREATE TABLE RoomTypeRates (
 hotel_id INTEGER NOT NULL, room_type_id INTEGER NOT NULL, rate_plan_id INTEGER NOT NULL,
 stay_date TEXT NOT NULL, price_per_night NUMERIC NOT NULL CHECK(price_per_night>0),
 is_public INTEGER NOT NULL DEFAULT 1 CHECK(is_public=1),
 PRIMARY KEY(room_type_id,rate_plan_id,stay_date),
 FOREIGN KEY(hotel_id,room_type_id) REFERENCES RoomTypes(hotel_id,room_type_id),
 FOREIGN KEY(room_type_id,is_public) REFERENCES RoomTypes(room_type_id,is_public),
 FOREIGN KEY(hotel_id,rate_plan_id) REFERENCES RatePlans(hotel_id,rate_plan_id)
);
CREATE TABLE RoomTypeInventory (
 room_type_id INTEGER NOT NULL,
 stay_date TEXT NOT NULL,
 is_public INTEGER NOT NULL DEFAULT 1 CHECK(is_public=1),
 total_quantity INTEGER NOT NULL CHECK(total_quantity>=0),
 reserved_quantity INTEGER NOT NULL DEFAULT 0 CHECK(reserved_quantity>=0),
 sold_quantity INTEGER NOT NULL DEFAULT 0 CHECK(sold_quantity>=0),
 blocked_quantity INTEGER NOT NULL DEFAULT 0 CHECK(blocked_quantity>=0),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 PRIMARY KEY(room_type_id,stay_date),
 FOREIGN KEY(room_type_id,is_public) REFERENCES RoomTypes(room_type_id,is_public),
 CHECK(reserved_quantity+sold_quantity+blocked_quantity<=total_quantity)
);
CREATE TABLE RoomInventoryBlocks (
 block_id INTEGER PRIMARY KEY AUTOINCREMENT,
 room_type_id INTEGER NOT NULL, is_public INTEGER NOT NULL DEFAULT 1 CHECK(is_public=1),
 start_date TEXT NOT NULL, end_date TEXT NOT NULL,
 quantity INTEGER NOT NULL CHECK(quantity>0), reason TEXT NOT NULL,
 created_by INTEGER NOT NULL REFERENCES Users(user_id),
 released_at TEXT NULL,
 FOREIGN KEY(room_type_id,is_public) REFERENCES RoomTypes(room_type_id,is_public),
 CHECK(end_date>start_date)
);
CREATE TABLE Bookings (
 booking_id INTEGER PRIMARY KEY AUTOINCREMENT,
 booking_code TEXT NOT NULL UNIQUE,
 hotel_id INTEGER NOT NULL REFERENCES Hotels(hotel_id),
 user_id INTEGER NOT NULL REFERENCES Users(user_id),
 checkin_date TEXT NOT NULL, checkout_date TEXT NOT NULL,
 guest_count INTEGER NOT NULL CHECK(guest_count>0),
 subtotal NUMERIC NOT NULL CHECK(subtotal>=0),
 discount_amount NUMERIC NOT NULL DEFAULT 0 CHECK(discount_amount>=0),
 total_amount NUMERIC GENERATED ALWAYS AS (subtotal-discount_amount) STORED,
 currency TEXT NOT NULL DEFAULT 'VND' CHECK(currency='VND'),
 booking_status TEXT NOT NULL CHECK(booking_status IN ('PENDING_PAYMENT','CONFIRMED','CHECKED_IN','CHECKED_OUT','COMPLETED','CANCELLED','EXPIRED','NO_SHOW')),
 hold_expires_at TEXT NOT NULL,
 special_request TEXT NULL,
 client_request_id TEXT NOT NULL,
 request_fingerprint BLOB NOT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(user_id,client_request_id), UNIQUE(hotel_id,booking_id),
 CHECK(checkout_date>checkin_date), CHECK(discount_amount<=subtotal)
);
CREATE TABLE BookingRooms (
 booking_room_id INTEGER PRIMARY KEY AUTOINCREMENT,
 hotel_id INTEGER NOT NULL, booking_id INTEGER NOT NULL,
 room_type_id INTEGER NOT NULL, rate_plan_id INTEGER NOT NULL,
 is_public INTEGER NOT NULL DEFAULT 1 CHECK(is_public=1),
 quantity INTEGER NOT NULL CHECK(quantity>0),
 adults INTEGER NOT NULL CHECK(adults>0),
 children INTEGER NOT NULL DEFAULT 0 CHECK(children>=0),
 policy_snapshot TEXT NOT NULL,
 free_cancel_hours_snapshot INTEGER NOT NULL CHECK(free_cancel_hours_snapshot>=0),
 late_refund_percent_snapshot NUMERIC NOT NULL CHECK(late_refund_percent_snapshot BETWEEN 0 AND 100),
 FOREIGN KEY(hotel_id,booking_id) REFERENCES Bookings(hotel_id,booking_id),
 FOREIGN KEY(hotel_id,room_type_id) REFERENCES RoomTypes(hotel_id,room_type_id),
 FOREIGN KEY(room_type_id,is_public) REFERENCES RoomTypes(room_type_id,is_public),
 FOREIGN KEY(hotel_id,rate_plan_id) REFERENCES RatePlans(hotel_id,rate_plan_id),
 UNIQUE(booking_id,room_type_id,rate_plan_id),
 UNIQUE(hotel_id,booking_id,room_type_id,booking_room_id)
);
CREATE TABLE BookingRoomNights (
 booking_room_id INTEGER NOT NULL REFERENCES BookingRooms(booking_room_id),
 stay_date TEXT NOT NULL,
 price_per_night NUMERIC NOT NULL CHECK(price_per_night>0),
 PRIMARY KEY(booking_room_id,stay_date)
);
CREATE TABLE BookingGuests (
 guest_id INTEGER PRIMARY KEY AUTOINCREMENT,
 booking_id INTEGER NOT NULL REFERENCES Bookings(booking_id),
 full_name TEXT NOT NULL, contact_email TEXT NULL,
 contact_phone TEXT NULL, is_primary INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX UX_BookingGuests_primary ON BookingGuests(booking_id) WHERE is_primary=1;
CREATE TABLE BookingStatusHistory (
 history_id INTEGER PRIMARY KEY AUTOINCREMENT, booking_id INTEGER NOT NULL REFERENCES Bookings(booking_id),
 old_status TEXT NULL, new_status TEXT NOT NULL,
 changed_by INTEGER NULL REFERENCES Users(user_id),
 reason TEXT NULL, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE CancellationRequests (
 cancellation_id INTEGER PRIMARY KEY AUTOINCREMENT,
 booking_id INTEGER NOT NULL REFERENCES Bookings(booking_id),
 requested_by INTEGER NOT NULL REFERENCES Users(user_id),
 reason TEXT NULL,
 status TEXT NOT NULL CHECK(status IN ('REQUESTED','APPROVED','REJECTED')),
 refund_quote NUMERIC NOT NULL CHECK(refund_quote>=0),
 resolved_at TEXT NULL, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE Stays (
 stay_id INTEGER PRIMARY KEY AUTOINCREMENT,
 hotel_id INTEGER NOT NULL, booking_id INTEGER NOT NULL UNIQUE,
 checked_in_at TEXT NULL, checked_out_at TEXT NULL,
 checkin_by INTEGER NULL REFERENCES Users(user_id),
 checkout_by INTEGER NULL REFERENCES Users(user_id),
 FOREIGN KEY(hotel_id,booking_id) REFERENCES Bookings(hotel_id,booking_id),
 UNIQUE(hotel_id,booking_id,stay_id),
 CHECK(checked_out_at IS NULL OR (checked_in_at IS NOT NULL AND checked_out_at>=checked_in_at))
);
CREATE TABLE RoomAssignments (
 assignment_id INTEGER PRIMARY KEY AUTOINCREMENT,
 hotel_id INTEGER NOT NULL, room_type_id INTEGER NOT NULL,
 booking_id INTEGER NOT NULL, booking_room_id INTEGER NOT NULL, room_id INTEGER NOT NULL,
 stay_id INTEGER NOT NULL, start_date TEXT NOT NULL, end_date TEXT NOT NULL,
 released_at TEXT NULL,
 FOREIGN KEY(hotel_id,room_type_id,room_id) REFERENCES Rooms(hotel_id,room_type_id,room_id),
 FOREIGN KEY(hotel_id,booking_id,room_type_id,booking_room_id) REFERENCES BookingRooms(hotel_id,booking_id,room_type_id,booking_room_id),
 FOREIGN KEY(hotel_id,booking_id,stay_id) REFERENCES Stays(hotel_id,booking_id,stay_id),
 CHECK(end_date>start_date)
);
CREATE TABLE StayIncidents (
 incident_id INTEGER PRIMARY KEY AUTOINCREMENT,
 stay_id INTEGER NOT NULL REFERENCES Stays(stay_id),
 reported_by INTEGER NOT NULL REFERENCES Users(user_id),
 description TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE Payments (
 payment_id INTEGER PRIMARY KEY AUTOINCREMENT,
 booking_id INTEGER NOT NULL REFERENCES Bookings(booking_id),
 payment_code TEXT NOT NULL UNIQUE,
 provider TEXT NOT NULL CHECK(provider IN ('VNPAY','MOMO','ZALOPAY','QR','MOCK')),
 amount NUMERIC NOT NULL CHECK(amount>=0),
 currency TEXT NOT NULL DEFAULT 'VND' CHECK(currency='VND'),
 payment_status TEXT NOT NULL DEFAULT 'PENDING' CHECK(payment_status IN ('PENDING','SUCCEEDED','FAILED','REVIEW')),
 gateway_transaction_id TEXT NULL,
 paid_at TEXT NULL, is_sandbox INTEGER NOT NULL DEFAULT 1 CHECK(is_sandbox=1),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE UNIQUE INDEX UX_Payment_gateway_txn ON Payments(provider,gateway_transaction_id) WHERE gateway_transaction_id IS NOT NULL;
CREATE TABLE PaymentWebhookEvents (
 event_id INTEGER PRIMARY KEY AUTOINCREMENT,
 payment_id INTEGER NOT NULL REFERENCES Payments(payment_id),
 provider TEXT NOT NULL,
 gateway_event_id TEXT NOT NULL,
 event_type TEXT NOT NULL, payload_digest BLOB NOT NULL,
 signature_verified INTEGER NOT NULL CHECK(signature_verified=1),
 result TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(provider,gateway_event_id)
);
CREATE TABLE Refunds (
 refund_id INTEGER PRIMARY KEY AUTOINCREMENT,
 payment_id INTEGER NOT NULL REFERENCES Payments(payment_id),
 refund_code TEXT NOT NULL UNIQUE,
 amount NUMERIC NOT NULL CHECK(amount>0),
 reason TEXT NOT NULL,
 refund_status TEXT NOT NULL CHECK(refund_status IN ('REQUESTED','PROCESSING','SUCCEEDED','FAILED')),
 gateway_refund_id TEXT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), completed_at TEXT NULL
);
CREATE TABLE Promotions (
 promotion_id INTEGER PRIMARY KEY AUTOINCREMENT,
 hotel_id INTEGER NULL REFERENCES Hotels(hotel_id),
 promotion_code TEXT NOT NULL UNIQUE,
 discount_type TEXT NOT NULL CHECK(discount_type IN ('FIXED','PERCENT')),
 discount_value NUMERIC NOT NULL CHECK(discount_value>0),
 minimum_order NUMERIC NOT NULL DEFAULT 0 CHECK(minimum_order>=0),
 maximum_discount NUMERIC NULL CHECK(maximum_discount>=0),
 starts_at TEXT NOT NULL, ends_at TEXT NOT NULL,
 usage_limit INTEGER NULL CHECK(usage_limit>0), is_active INTEGER NOT NULL DEFAULT 1,
 CHECK(ends_at>starts_at), CHECK(discount_type<>'PERCENT' OR discount_value<=100)
);
CREATE TABLE PromotionUsages (
 promotion_id INTEGER NOT NULL REFERENCES Promotions(promotion_id),
 booking_id INTEGER NOT NULL UNIQUE REFERENCES Bookings(booking_id),
 discount_amount NUMERIC NOT NULL CHECK(discount_amount>=0),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 PRIMARY KEY(promotion_id,booking_id)
);
CREATE TABLE Reviews (
 review_id INTEGER PRIMARY KEY AUTOINCREMENT,
 booking_id INTEGER NOT NULL UNIQUE REFERENCES Bookings(booking_id),
 rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
 comment TEXT NULL, status TEXT NOT NULL DEFAULT 'PUBLISHED' CHECK(status IN ('PUBLISHED','HIDDEN','PENDING')),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE ReviewReports (
 report_id INTEGER PRIMARY KEY AUTOINCREMENT,
 review_id INTEGER NOT NULL REFERENCES Reviews(review_id),
 reporter_id INTEGER NOT NULL REFERENCES Users(user_id),
 reason TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(review_id,reporter_id)
);
CREATE TABLE Favorites (
 user_id INTEGER NOT NULL REFERENCES Users(user_id),
 hotel_id INTEGER NOT NULL REFERENCES Hotels(hotel_id),
 PRIMARY KEY(user_id,hotel_id)
);
CREATE TABLE Notifications (
 notification_id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL REFERENCES Users(user_id),
 title TEXT NOT NULL, message TEXT NOT NULL,
 read_at TEXT NULL, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE OutboxMessages (
 message_id INTEGER PRIMARY KEY AUTOINCREMENT,
 event_key TEXT NOT NULL UNIQUE,
 event_type TEXT NOT NULL,
 entity_id INTEGER NOT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 processed_at TEXT NULL, attempts INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE EmailLogs (
 email_log_id INTEGER PRIMARY KEY AUTOINCREMENT,
 message_id INTEGER NULL REFERENCES OutboxMessages(message_id),
 user_id INTEGER NOT NULL REFERENCES Users(user_id),
 template_code TEXT NOT NULL, status TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE AuditLogs (
 log_id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NULL REFERENCES Users(user_id),
 hotel_id INTEGER NULL REFERENCES Hotels(hotel_id),
 action TEXT NOT NULL, entity_type TEXT NOT NULL, entity_id TEXT NOT NULL,
 details_redacted TEXT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IX_Hotels_search ON Hotels(city,status);
CREATE INDEX IX_HotelUsers_user ON HotelUsers(user_id,is_active);
CREATE INDEX IX_RoomTypes_hotel ON RoomTypes(hotel_id,is_public,status);
CREATE INDEX IX_Bookings_user ON Bookings(user_id,created_at DESC);
CREATE INDEX IX_Bookings_expiry ON Bookings(booking_status,hold_expires_at);
CREATE INDEX IX_Bookings_hotel ON Bookings(hotel_id,checkin_date,checkout_date);
CREATE INDEX IX_Payments_booking ON Payments(booking_id,payment_status);
CREATE INDEX IX_RoomAssignments_overlap ON RoomAssignments(room_id,start_date,end_date);
CREATE INDEX IX_StaffAssignments_overlap ON StaffRoomAssignments(room_id,start_date,end_date);
CREATE INDEX IX_Otp_user ON EmailVerificationOtps(user_id,purpose,created_at DESC);
CREATE INDEX IX_Outbox_pending ON OutboxMessages(processed_at,created_at);
