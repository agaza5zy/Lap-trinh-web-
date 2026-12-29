import crypto from 'node:crypto';
import {assert,fail,email,text,sha,hmac,random,uuid,now,later,constantEqual,passwordHash,passwordVerify,parseCookies,audit} from './util.mjs';
export async function readProfile(tx,userId){
 const u=await tx.one('SELECT user_id,username,email,full_name,phone,avatar_url,status,email_verified_at FROM Users WHERE user_id=?',[userId]);
 if(!u)return null;
 const global=await tx.all('SELECT r.role_code FROM UserRoles ur JOIN Roles r ON ur.role_id=r.role_id WHERE ur.user_id=?',[userId]);
 const scoped=await tx.all('SELECT hu.hotel_id,r.role_code FROM HotelUsers hu JOIN Roles r ON hu.role_id=r.role_id WHERE hu.user_id=? AND hu.is_active=1',[userId]);
 const oauth=await tx.all('SELECT provider,provider_email,created_at FROM UserOAuthAccounts WHERE user_id=? ORDER BY created_at',[userId]);
 return {oauthAccounts:oauth.map(x=>({provider:x.provider,email:x.provider_email,linkedAt:x.created_at})),userId:String(u.user_id),username:u.username,email:u.email,fullName:u.full_name,phone:u.phone,avatarUrl:u.avatar_url,status:u.status,verified:!!u.email_verified_at,roles:[...new Set([...global,...scoped].map(r=>r.role_code))],hotels:scoped.map(r=>({hotelId:String(r.hotel_id),role:r.role_code}))};
}
export function requireRole(user,...roles){assert(user,401,'AUTH_REQUIRED','Bạn cần đăng nhập.');assert(user.roles.some(x=>roles.includes(x)),403,'FORBIDDEN','Bạn không có quyền thực hiện.')}
export function requireHotel(user,hotelId,...roles){assert(user,401,'AUTH_REQUIRED','Bạn cần đăng nhập.');if(user.roles.includes('SUPER_ADMIN'))return;assert(user.hotels.some(h=>h.hotelId===String(hotelId)&&roles.includes(h.role)),403,'FORBIDDEN','Không có quyền đối với khách sạn này.')}
export function totpStep(secret,code,at=Date.now()){
 if(typeof secret!=='string'||typeof code!=='string'||!/^[0-9]{6}$/.test(code))return null;
 const s=secret.replace(/\s|=/g,'').toUpperCase(),alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';if(s.length<32||!/^[A-Z2-7]+$/.test(s))return null;
 let bits=0,value=0;const bytes=[];for(const ch of s){value=(value<<5)|alphabet.indexOf(ch);bits+=5;if(bits>=8){bits-=8;bytes.push((value>>>bits)&255);value&=(1<<bits)-1}}
 const current=Math.floor(at/30000);for(const step of [current,current-1,current+1]){const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(step));const hash=crypto.createHmac('sha1',Buffer.from(bytes)).update(counter).digest();const offset=hash[hash.length-1]&15;const expected=String((hash.readUInt32BE(offset)&0x7fffffff)%1000000).padStart(6,'0');if(constantEqual(expected,code))return step}return null;
}
export function createAuth(db,c){
 const lastTotp=new Map();
 const otpHash=(otp,user,purpose,target)=>hmac(c.otpSecret,`${user}:${purpose}:${target}:${otp}`);
 const csrf=token=>hmac(c.csrfSecret,token).toString('base64url');
 const sessionCookie=(token,expired=false)=>`vn_session=${expired?'':encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=${c.cookieCrossSite?'None':'Lax'}${c.production||c.cookieCrossSite?'; Secure':''}; Max-Age=${expired?0:c.sessionHours*3600}`;
 async function mail(to,subject,content){if(c.smtp.host){const {default:nodemailer}=await import('nodemailer');const transport=nodemailer.createTransport({host:c.smtp.host,port:c.smtp.port,secure:c.smtp.secure,requireTLS:!c.smtp.secure,auth:c.smtp.user?{user:c.smtp.user,pass:c.smtp.password}:undefined});await transport.sendMail({from:c.smtp.from,to,subject,text:content});}else if(!c.demo)fail(503,'MAIL_UNAVAILABLE','Dịch vụ email chưa được cấu hình.');}
 async function issueOtp(tx,userId,purpose,target){
  const recent=await tx.one('SELECT MAX(created_at) AS latest FROM EmailVerificationOtps WHERE user_id=? AND purpose=?',[userId,purpose]);
  if(recent?.latest)assert(Date.now()-Date.parse(recent.latest)>=30000,429,'OTP_COOLDOWN','Vui lòng chờ ít nhất 30 giây trước khi gửi lại.');
  await tx.run('UPDATE EmailVerificationOtps SET consumed_at=? WHERE user_id=? AND purpose=? AND consumed_at IS NULL',[now(),userId,purpose]);
  const otp=String(crypto.randomInt(100000,1000000));
  await tx.insert('EmailVerificationOtps',{user_id:userId,purpose,target_email:target,otp_hash:otpHash(otp,userId,purpose,target),attempts:0,created_at:now(),expires_at:later(300000)});
  return otp;
 }
 async function deliver(target,otp){if(otp)await mail(target,'Mã xác minh VNHotel',`Mã OTP: ${otp}. Hết hạn sau 5 phút. Không chia sẻ mã này.`);return {message:'Nếu thông tin hợp lệ, mã xác minh sẽ được gửi.',...(otp&&c.demo&&c.showOtp?{demoOtp:otp}:{})};}
 async function createSession(tx,uid){const token=random();await tx.insert('UserSessions',{session_id:uuid(),user_id:uid,refresh_token_hash:sha(token),created_at:now(),expires_at:later(c.sessionHours*3600000)});return {profile:await readProfile(tx,uid),csrfToken:csrf(token),cookie:sessionCookie(token)}}
 return {
  sessionCookie,csrf,mail,
  async authenticate(headers){const token=parseCookies(headers.cookie).vn_session;if(!token||token.length>128)return null;
   return db.tx(async tx=>{const s=await tx.one('SELECT s.session_id,s.user_id,s.expires_at,s.revoked_at,u.status FROM UserSessions s JOIN Users u ON u.user_id=s.user_id WHERE s.refresh_token_hash=?',[sha(token)]);if(!s||s.revoked_at||s.expires_at<=now()||s.status!=='ACTIVE')return null;return {user:await readProfile(tx,s.user_id),sessionId:s.session_id,token,csrfToken:csrf(token)}});
  },
  async register(b){const username=text(b.username,'Username',3,64).toLowerCase(),target=email(b.email),fullName=text(b.fullName,'Họ tên',2,160);assert(/^[a-z0-9_.-]+$/.test(username),422,'INVALID_USERNAME','Username chỉ gồm a-z, 0-9, dấu chấm, gạch ngang/gạch dưới.');assert(b.password===b.confirmPassword&&b.acceptTerms===true,422,'INVALID_INPUT','Mật khẩu xác nhận và điều khoản bắt buộc.');const hash=await passwordHash(b.password);
   const otp=await db.tx(async tx=>{const exists=await tx.one('SELECT user_id FROM Users WHERE username=? OR email=?',[username,target]);if(exists)return null;const uid=await tx.insert('Users',{username,email:target,password_hash:hash,full_name:fullName,phone:b.phone?text(b.phone,'Số điện thoại',3,30):null,status:'PENDING',terms_accepted_at:now()},'user_id');const role=await tx.one("SELECT role_id FROM Roles WHERE role_code='CUSTOMER'");assert(role,500,'SEED_REQUIRED','Role CUSTOMER chưa khởi tạo.');await tx.insert('UserRoles',{user_id:uid,role_id:role.role_id});return issueOtp(tx,uid,'REGISTER',target)});return deliver(target,otp);
  },
  async requestOtp(b,auth){const target=email(b.email),purpose=b.purpose;assert(['REGISTER','RESET','CHANGE_EMAIL'].includes(purpose),422,'INVALID_PURPOSE','Mục đích OTP không hợp lệ.');
   const otp=await db.tx(async tx=>{let u;if(purpose==='CHANGE_EMAIL'){assert(auth,401,'AUTH_REQUIRED','Cần đăng nhập.');if(await tx.one('SELECT user_id FROM Users WHERE email=?',[target]))return null;u=await tx.one('SELECT user_id,status FROM Users WHERE user_id=?',[Number(auth.user.userId)]);}
    else u=await tx.one('SELECT user_id,status FROM Users WHERE email=?',[target]);if(!u||(purpose==='REGISTER'?u.status!=='PENDING':u.status!=='ACTIVE'))return null;return issueOtp(tx,u.user_id,purpose,target)});return deliver(target,otp);
  },
  async verifyOtp(b,auth){const target=email(b.email),purpose=b.purpose;assert(['REGISTER','RESET','CHANGE_EMAIL'].includes(purpose)&&typeof b.otp==='string'&&/^\d{6}$/.test(b.otp),422,'INVALID_OTP','Mã xác minh không hợp lệ.');
   const result=await db.tx(async tx=>{
    let u=purpose==='CHANGE_EMAIL'&&auth?await tx.one('SELECT user_id,status FROM Users WHERE user_id=?',[Number(auth.user.userId)]):await tx.one('SELECT user_id,status FROM Users WHERE email=?',[target]);
    if(!u||purpose==='CHANGE_EMAIL'&&!auth||purpose==='REGISTER'&&u.status!=='PENDING'||purpose!=='REGISTER'&&u.status!=='ACTIVE')return null;
    const rows=await tx.all('SELECT * FROM EmailVerificationOtps WHERE user_id=? AND purpose=? AND target_email=? AND consumed_at IS NULL ORDER BY otp_id DESC',[u.user_id,purpose,target]);const row=rows[0];
    if(!row||row.attempts>=5||row.expires_at<=now())return null;
    if(!constantEqual(row.otp_hash,otpHash(b.otp,u.user_id,purpose,target))){await tx.run('UPDATE EmailVerificationOtps SET attempts=attempts+1 WHERE otp_id=? AND attempts<5',[row.otp_id]);return null;}
    await tx.run('UPDATE EmailVerificationOtps SET consumed_at=? WHERE otp_id=?',[now(),row.otp_id]);
    if(purpose==='REGISTER')await tx.run("UPDATE Users SET status='ACTIVE',email_verified_at=? WHERE user_id=? AND status='PENDING'",[now(),u.user_id]);
    if(purpose==='CHANGE_EMAIL'){assert(!await tx.one('SELECT user_id FROM Users WHERE email=?',[target]),409,'EMAIL_UNAVAILABLE','Email không khả dụng.');await tx.run('UPDATE Users SET email=?,email_verified_at=? WHERE user_id=?',[target,now(),u.user_id]);await audit(tx,u.user_id,null,'CHANGE_EMAIL','User',u.user_id);}
    if(purpose==='RESET'){const grant=random();await tx.insert('PasswordResetGrants',{user_id:u.user_id,otp_id:row.otp_id,grant_hash:sha(grant),expires_at:later(300000)});return {verified:true,resetGrant:grant}}
    return {verified:true};});
   assert(result,422,'INVALID_OTP','Mã sai, hết hạn hoặc đã được sử dụng.');return result;
  },
  async login(b){const identifier=text(b.identifier,'Username/email',1,254).toLowerCase();const u=await db.tx(tx=>tx.one('SELECT user_id,password_hash,status,email_verified_at FROM Users WHERE username=? OR email=?',[identifier,identifier]));
   const verified=await passwordVerify(b.password,u?.password_hash);assert(u&&u.password_hash&&verified&&u.status==='ACTIVE'&&u.email_verified_at,401,'INVALID_CREDENTIALS','Thông tin đăng nhập không hợp lệ hoặc tài khoản chưa xác minh.');
   return db.tx(async tx=>{const current=await tx.one('SELECT status,password_hash FROM Users WHERE user_id=?',[u.user_id]);assert(current?.status==='ACTIVE'&&current.password_hash===u.password_hash,401,'INVALID_CREDENTIALS','Thông tin đăng nhập không hợp lệ.');const profile=await readProfile(tx,u.user_id);if(!c.demo&&profile.roles.includes('SUPER_ADMIN')){const step=totpStep(c.adminTotpSecrets?.[profile.username],b.adminOtp);assert(step!==null&&step>(lastTotp.get(profile.userId)??-1),401,'MFA_REQUIRED','Mã xác thực quản trị không hợp lệ hoặc đã dùng.');lastTotp.set(profile.userId,step)}return createSession(tx,u.user_id)});
  },
  async reset(b){assert(b.newPassword===b.confirmPassword&&typeof b.resetGrant==='string'&&b.resetGrant.length<=128,422,'INVALID_INPUT','Thông tin đặt lại mật khẩu không hợp lệ.');const hash=await passwordHash(b.newPassword);await db.tx(async tx=>{const g=await tx.one('SELECT * FROM PasswordResetGrants WHERE grant_hash=?',[sha(b.resetGrant)]);assert(g&&!g.consumed_at&&g.expires_at>now(),422,'RESET_EXPIRED','Yêu cầu hết hạn hoặc đã sử dụng.');await tx.run('UPDATE PasswordResetGrants SET consumed_at=? WHERE grant_id=?',[now(),g.grant_id]);await tx.run('UPDATE Users SET password_hash=? WHERE user_id=? AND status=?',[hash,g.user_id,'ACTIVE']);await tx.run('UPDATE UserSessions SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL',[now(),g.user_id]);await audit(tx,g.user_id,null,'RESET_PASSWORD','User',g.user_id);});return {message:'Đã đặt lại mật khẩu.'}},
  async changePassword(auth,b){assert(b.newPassword===b.confirmPassword,422,'INVALID_INPUT','Mật khẩu không trùng khớp.');const uid=Number(auth.user.userId);const old=await db.tx(tx=>tx.one('SELECT password_hash FROM Users WHERE user_id=?',[uid]));assert(old?.password_hash&&await passwordVerify(b.currentPassword,old.password_hash),401,'INVALID_CREDENTIALS','Mật khẩu hiện tại không đúng.');const hash=await passwordHash(b.newPassword);await db.tx(async tx=>{assert(await tx.run('UPDATE Users SET password_hash=? WHERE user_id=? AND password_hash=?',[hash,uid,old.password_hash])===1,409,'CONFLICT','Hãy thử lại.');await tx.run('UPDATE UserSessions SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL',[now(),uid]);await audit(tx,uid,null,'CHANGE_PASSWORD','User',uid)});return {message:'Đã đổi mật khẩu, vui lòng đăng nhập lại.',cookie:sessionCookie('',true)}},
  async logout(auth){if(auth)await db.tx(tx=>tx.run('UPDATE UserSessions SET revoked_at=? WHERE session_id=?',[now(),auth.sessionId]));return {message:'Đã đăng xuất.',cookie:sessionCookie('',true)}},
  async refresh(auth){return db.tx(async tx=>{assert(await tx.run('UPDATE UserSessions SET revoked_at=? WHERE session_id=? AND revoked_at IS NULL',[now(),auth.sessionId])===1,401,'SESSION_EXPIRED','Phiên không còn hiệu lực.');return createSession(tx,Number(auth.user.userId))})},
  async oauthSession(provider,claims){return db.tx(async tx=>{let link=await tx.one('SELECT user_id FROM UserOAuthAccounts WHERE provider=? AND provider_subject=?',[provider,claims.sub]);let uid=link?.user_id;
   if(!uid){assert(claims.email&&claims.email_verified,403,'OAUTH_EMAIL','Nhà cung cấp chưa xác minh email.');const target=email(claims.email);assert(!await tx.one('SELECT user_id FROM Users WHERE email=?',[target]),409,'OAUTH_LINK_REQUIRED','Email đã tồn tại. Hãy đăng nhập tài khoản hiện có và liên hệ hỗ trợ để liên kết.');uid=await tx.insert('Users',{username:provider.toLowerCase()+'_'+random(9).toLowerCase(),email:target,full_name:(claims.name||'Khách VNHotel').slice(0,160),status:'ACTIVE',email_verified_at:now(),terms_accepted_at:now()},'user_id');const role=await tx.one("SELECT role_id FROM Roles WHERE role_code='CUSTOMER'");await tx.insert('UserRoles',{user_id:uid,role_id:role.role_id});await tx.insert('UserOAuthAccounts',{user_id:uid,provider,provider_subject:claims.sub,provider_email:target});}
   const u=await tx.one('SELECT status FROM Users WHERE user_id=?',[uid]);assert(u?.status==='ACTIVE',403,'ACCOUNT_LOCKED','Tài khoản không khả dụng.');const profile=await readProfile(tx,uid);assert(c.demo||!profile.roles.includes('SUPER_ADMIN'),403,'MFA_REQUIRED','Quản trị viên phải đăng nhập bằng mật khẩu và MFA.');return createSession(tx,uid);
  })}
 };
}
