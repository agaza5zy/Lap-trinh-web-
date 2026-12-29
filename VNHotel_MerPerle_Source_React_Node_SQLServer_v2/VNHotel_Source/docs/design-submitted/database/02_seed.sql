-- Purely synthetic demonstration dataset; no real MerPerle data/credentials.
SET XACT_ABORT ON;
BEGIN TRAN;
INSERT dbo.Roles(role_code) VALUES ('CUSTOMER'),('HOTEL_MANAGER'),('HOTEL_STAFF'),('SUPER_ADMIN');
INSERT dbo.Permissions(permission_code) VALUES ('BOOK_OWN'),('MANAGE_HOTEL'),('MANAGE_INVENTORY'),('MANAGE_STAFF'),('MANAGE_BOOKINGS'),('STAY_CHECKIN'),('STAY_CHECKOUT'),('VIEW_HOTEL_REPORTS'),('APPROVE_HOTEL'),('ADMIN_USERS'),('ADMIN_FINANCE'),('VIEW_AUDIT'),('MODERATE_REVIEWS');
INSERT dbo.RolePermissions
SELECT r.role_id,p.permission_id FROM dbo.Roles r CROSS JOIN dbo.Permissions p
WHERE (r.role_code='CUSTOMER' AND p.permission_code='BOOK_OWN')
 OR (r.role_code='HOTEL_MANAGER' AND p.permission_code IN ('MANAGE_HOTEL','MANAGE_INVENTORY','MANAGE_STAFF','MANAGE_BOOKINGS','STAY_CHECKIN','STAY_CHECKOUT','VIEW_HOTEL_REPORTS'))
 OR (r.role_code='HOTEL_STAFF' AND p.permission_code IN ('MANAGE_BOOKINGS','STAY_CHECKIN','STAY_CHECKOUT'))
 OR r.role_code='SUPER_ADMIN';
INSERT dbo.Hotels(slug,hotel_name,city,address,description,status,is_demo)
VALUES ('merperle-dalat-demo',N'MerPerle Dalat Hotel',N'Đà Lạt',N'Đà Lạt — địa chỉ mẫu, chưa xác minh',N'Mô phỏng khách sạn 400 phòng phục vụ thiết kế VNHotel; không phải dữ liệu vận hành thật.','ACTIVE',1);
DECLARE @h bigint=SCOPE_IDENTITY();
INSERT dbo.RoomTypes(hotel_id,type_code,room_type_name,max_adults,max_children,is_public,capacity)
VALUES (@h,'SINGLE_STD',N'Đơn tiêu chuẩn',1,0,1,150),
       (@h,'SINGLE_PREMIUM',N'Đơn cao cấp',1,0,1,50),
       (@h,'DOUBLE',N'Phòng đôi',2,0,1,180),
       (@h,'STAFF',N'Phòng nhân viên',1,0,0,20);
;WITH numbers AS (
 SELECT 1 n UNION ALL SELECT n+1 FROM numbers WHERE n<180
)
INSERT dbo.Rooms(hotel_id,room_type_id,room_code,operational_status)
SELECT @h,t.room_type_id,
 CASE t.type_code WHEN 'SINGLE_STD' THEN 'S' WHEN 'SINGLE_PREMIUM' THEN 'P' WHEN 'DOUBLE' THEN 'D' ELSE 'NV' END
 + RIGHT('000'+CONVERT(varchar(3),n.n),3),
 CASE WHEN t.is_public=1 THEN 'READY' ELSE 'INTERNAL' END
FROM dbo.RoomTypes t CROSS JOIN numbers n
WHERE t.hotel_id=@h AND n.n<=t.capacity OPTION(MAXRECURSION 200);
INSERT dbo.CancellationPolicies(hotel_id,policy_name,free_cancel_hours,late_refund_percent,policy_text)
VALUES (@h,N'Hoàn tiền linh hoạt mẫu',48,50,N'Mô phỏng: hủy ít nhất 48 giờ trước giờ nhận phòng được hoàn 100%, muộn hơn hoàn 50% trước check-in; sau check-in xử lý riêng.');
DECLARE @policy bigint=SCOPE_IDENTITY();
INSERT dbo.RatePlans(hotel_id,policy_id,plan_name,meal_included) VALUES(@h,@policy,N'Giá linh hoạt mẫu',0);
DECLARE @rate bigint=SCOPE_IDENTITY();
DECLARE @today date=CONVERT(date,DATEADD(hour,7,SYSUTCDATETIME()));
;WITH days AS (SELECT @today d UNION ALL SELECT DATEADD(day,1,d) FROM days WHERE d<DATEADD(day,364,@today))
INSERT dbo.RoomTypeInventory(room_type_id,stay_date,total_quantity)
SELECT t.room_type_id,d.d,t.capacity FROM dbo.RoomTypes t CROSS JOIN days d
WHERE t.hotel_id=@h AND t.is_public=1 OPTION(MAXRECURSION 400);
INSERT dbo.RoomTypeRates(hotel_id,room_type_id,rate_plan_id,stay_date,price_per_night)
SELECT @h, t.room_type_id,@rate,i.stay_date,
 CASE t.type_code WHEN 'SINGLE_STD' THEN 950000 WHEN 'SINGLE_PREMIUM' THEN 1600000 ELSE 1450000 END
 * CASE WHEN DATEDIFF(day,'19000101',i.stay_date)%7 IN (5,6) THEN 1.15 ELSE 1 END
FROM dbo.RoomTypeInventory i JOIN dbo.RoomTypes t ON t.room_type_id=i.room_type_id WHERE t.hotel_id=@h;
INSERT dbo.Amenities(amenity_name) VALUES(N'Wi-Fi mẫu'),(N'Điều hòa mẫu'),(N'Phòng tắm riêng mẫu');
INSERT dbo.HotelAmenities SELECT @h,amenity_id FROM dbo.Amenities;
INSERT dbo.RoomAmenities SELECT t.room_type_id,a.amenity_id FROM dbo.RoomTypes t CROSS JOIN dbo.Amenities a WHERE t.hotel_id=@h AND t.is_public=1;
COMMIT;
SELECT type_code,capacity,is_public FROM dbo.RoomTypes WHERE hotel_id=@h ORDER BY type_code;
SELECT COUNT(*) AS PhysicalRooms, SUM(CASE WHEN t.is_public=1 THEN 1 ELSE 0 END) AS SellableRooms
FROM dbo.Rooms r JOIN dbo.RoomTypes t ON t.room_type_id=r.room_type_id WHERE r.hotel_id=@h;
