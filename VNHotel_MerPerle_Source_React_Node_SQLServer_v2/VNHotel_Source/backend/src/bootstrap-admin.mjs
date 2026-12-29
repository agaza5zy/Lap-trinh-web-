// Run once from a private terminal, only on a new non-demo SQL Server database.
import {loadConfig} from './config.mjs';
import {openDatabase} from './db.mjs';
import {assert,email,now,passwordHash,text} from './util.mjs';
const c=loadConfig();
assert(!c.demo&&c.dbProvider==='mssql',400,'BOOTSTRAP_FORBIDDEN','Chỉ dùng cho SQL Server không demo.');
const username=text(process.env.BOOTSTRAP_ADMIN_USERNAME,'Username',3,60).toLowerCase(),address=email(process.env.BOOTSTRAP_ADMIN_EMAIL),name=text(process.env.BOOTSTRAP_ADMIN_NAME,'Họ tên',2,160);
assert(/^[a-z0-9_.-]+$/.test(username)&&/^[A-Z2-7]{32,}$/i.test(c.adminTotpSecrets?.[username]||''),400,'MFA_REQUIRED','Cấu hình username và secret MFA base32 riêng.');
const hash=await passwordHash(process.env.BOOTSTRAP_ADMIN_PASSWORD);
const db=await openDatabase(c);
try{await db.tx(async tx=>{
 const role=await tx.one("SELECT role_id FROM Roles WHERE role_code='SUPER_ADMIN'");assert(role,500,'SEED_REQUIRED','Chưa tạo vai trò hệ thống.');
 assert(!await tx.one('SELECT user_id FROM UserRoles WHERE role_id=?',[role.role_id]),409,'ADMIN_EXISTS','Đã có Super Admin; không chạy lại.');
 assert(!await tx.one('SELECT user_id FROM Users WHERE username=? OR email=?',[username,address]),409,'USER_EXISTS','Tài khoản đã có.');
 const uid=await tx.insert('Users',{username,email:address,password_hash:hash,full_name:name,status:'ACTIVE',email_verified_at:now(),terms_accepted_at:now()},'user_id');
 await tx.insert('UserRoles',{user_id:uid,role_id:role.role_id});
});console.log('Đã tạo Super Admin. Xóa thông tin bootstrap khỏi biến môi trường.')}finally{await db.close()}
