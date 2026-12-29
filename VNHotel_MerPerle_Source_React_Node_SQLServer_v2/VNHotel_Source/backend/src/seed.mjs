import {passwordHash,localDate,dayAfter,now,assert} from './util.mjs';
const PERMISSIONS=['BOOK_OWN','MANAGE_HOTEL','MANAGE_INVENTORY','MANAGE_STAFF','MANAGE_BOOKINGS','STAY_CHECKIN','STAY_CHECKOUT','VIEW_HOTEL_REPORTS','APPROVE_HOTEL','ADMIN_USERS','ADMIN_FINANCE','VIEW_AUDIT','MODERATE_REVIEWS'];
const ROLE_MAP={CUSTOMER:['BOOK_OWN'],HOTEL_MANAGER:PERMISSIONS.slice(1,8),HOTEL_STAFF:['MANAGE_BOOKINGS','STAY_CHECKIN','STAY_CHECKOUT'],SUPER_ADMIN:PERMISSIONS};
export const demoRooms=[{code:'SINGLE_STD',name:'Đơn tiêu chuẩn',capacity:150,adults:1,public:true,price:950000,prefix:'S',description:'Phòng yên tĩnh cho một người, thiết kế ấm cúng.'},{code:'SINGLE_PREMIUM',name:'Đơn cao cấp',capacity:50,adults:1,public:true,price:1600000,prefix:'P',description:'Không gian rộng rãi và tiện nghi nâng cấp dành cho một khách.'},{code:'DOUBLE',name:'Phòng đôi',capacity:180,adults:2,public:true,price:1450000,prefix:'D',description:'Lựa chọn ấm cúng dành cho hai khách.'},{code:'STAFF',name:'Phòng nhân viên',capacity:20,adults:1,public:false,prefix:'NV',description:'Dành riêng cho nhân viên, không bán.'}];
export async function seedCatalog(db){
 return db.tx(async tx=>{
  const existing=await tx.one("SELECT hotel_id FROM Hotels WHERE slug='merperle-dalat-demo'");if(existing)return existing.hotel_id;
  for(const [role,perms] of Object.entries(ROLE_MAP)){
   let r=await tx.one('SELECT role_id FROM Roles WHERE role_code=?',[role]);const roleId=r?.role_id||await tx.insert('Roles',{role_code:role},'role_id');
   for(const perm of perms){let p=await tx.one('SELECT permission_id FROM Permissions WHERE permission_code=?',[perm]);const permId=p?.permission_id||await tx.insert('Permissions',{permission_code:perm},'permission_id');if(!await tx.one('SELECT role_id FROM RolePermissions WHERE role_id=? AND permission_id=?',[roleId,permId]))await tx.insert('RolePermissions',{role_id:roleId,permission_id:permId});}
  }
  const hotel=await tx.insert('Hotels',{slug:'merperle-dalat-demo',hotel_name:'MerPerle Dalat Hotel',city:'Đà Lạt',address:'Đà Lạt — địa chỉ minh họa',description:'Khách sạn mẫu cho hệ thống VNHotel. 400 phòng giả lập, không phải dữ liệu vận hành thật.',timezone:'Asia/Ho_Chi_Minh',checkin_time:'14:00',checkout_time:'12:00',status:'ACTIVE',is_demo:true},'hotel_id');
  const policy=await tx.insert('CancellationPolicies',{hotel_id:hotel,policy_name:'Linh hoạt mẫu',free_cancel_hours:48,late_refund_percent:50,policy_text:'Hủy ít nhất 48 giờ trước nhận phòng: hoàn 100%; muộn hơn trước nhận phòng: hoàn 50% (mô phỏng).'},'policy_id');
  const plan=await tx.insert('RatePlans',{hotel_id:hotel,policy_id:policy,plan_name:'Giá linh hoạt mẫu',meal_included:false,is_active:true},'rate_plan_id');
  for(const r of demoRooms){
   const type=await tx.insert('RoomTypes',{hotel_id:hotel,type_code:r.code,room_type_name:r.name,description:r.description,max_adults:r.adults,max_children:0,is_public:r.public,capacity:r.capacity,status:'ACTIVE'},'room_type_id');
   for(let i=1;i<=r.capacity;i++)await tx.insert('Rooms',{hotel_id:hotel,room_type_id:type,room_code:r.prefix+String(i).padStart(3,'0'),operational_status:r.public?'READY':'INTERNAL',is_active:true});
   if(r.public)for(let j=0;j<365;j++){let d=dayAfter(localDate(),j),weekend=[0,6].includes(new Date(d+'T00:00:00Z').getUTCDay());await tx.insert('RoomTypeInventory',{room_type_id:type,stay_date:d,total_quantity:r.capacity});await tx.insert('RoomTypeRates',{hotel_id:hotel,room_type_id:type,rate_plan_id:plan,stay_date:d,price_per_night:Math.round(r.price*(weekend?1.15:1))});}
  }
  for(const name of ['Wi-Fi','Điều hòa','Phòng tắm riêng','Lễ tân']){let a=await tx.one('SELECT amenity_id FROM Amenities WHERE amenity_name=?',[name]);const aid=a?.amenity_id||await tx.insert('Amenities',{amenity_name:name},'amenity_id');await tx.insert('HotelAmenities',{hotel_id:hotel,amenity_id:aid});}
  return hotel;
 });
}
export async function seedAccounts(db,c){
 assert(c.demo&&!c.production,400,'DEMO_ONLY','Chỉ tạo tài khoản demo trong môi trường thử nghiệm.');
 const password=process.env.DEMO_PASSWORD||'DemoVNHotel!2027';
 const digest=await passwordHash(password);
 return db.tx(async tx=>{
  const hotel=await tx.one("SELECT hotel_id FROM Hotels WHERE slug='merperle-dalat-demo'");assert(hotel,500,'SEED_REQUIRED','Chạy database seed trước.');
  for(const [username,name,role] of [['customer','Khách hàng mẫu','CUSTOMER'],['manager','Quản lý mẫu','HOTEL_MANAGER'],['staff','Lễ tân mẫu','HOTEL_STAFF'],['admin','Super Admin mẫu','SUPER_ADMIN']]){
   const existing=await tx.one('SELECT user_id FROM Users WHERE username=?',[username]);if(existing)continue;
   const uid=await tx.insert('Users',{username,email:username+'@example.invalid',password_hash:digest,full_name:name,status:'ACTIVE',email_verified_at:now(),terms_accepted_at:now()},'user_id');
   const r=await tx.one('SELECT role_id FROM Roles WHERE role_code=?',[role]);
   if(role==='HOTEL_MANAGER'||role==='HOTEL_STAFF')await tx.insert('HotelUsers',{hotel_id:hotel.hotel_id,user_id:uid,role_id:r.role_id,is_active:true});
   else await tx.insert('UserRoles',{user_id:uid,role_id:r.role_id});
  }
 });
}
