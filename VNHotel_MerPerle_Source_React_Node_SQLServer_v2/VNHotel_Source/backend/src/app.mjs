import {createAuth,requireRole} from './auth.mjs';
import {createBookingService} from './booking.mjs';
import {createCatalog} from './catalog.mjs';
import {createAccountAdmin} from './account-admin.mjs';
import {createOAuth,createVnpay} from './providers.mjs';
import {AppError,assert,fail,constantEqual,uuid} from './util.mjs';
import {loadConfig} from './config.mjs';
import {openDatabase} from './db.mjs';
import {seedCatalog,seedAccounts} from './seed.mjs';

const jsonResult=(data,status=200,headers={})=>({data,status,headers});
export async function createApplication(config=loadConfig(),options={}){
 const c=config,db=options.db||await openDatabase(c);
 if(c.dbProvider==='sqlite'&&c.demo){await seedCatalog(db);await seedAccounts(db,c)}
 const auth=createAuth(db,c),booking=createBookingService(db,c),catalog=createCatalog(db,booking),admin=createAccountAdmin(db,c),oauth=createOAuth(c,auth),vnpay=createVnpay(c,booking);
 const routes=[];
 function route(method,pattern,access,fn,flags={}){let names=[];const expression=pattern.replace(/:([A-Za-z]+)/g,(_,n)=>{names.push(n);return '([^/]+)'});routes.push({method,path:pattern,re:new RegExp('^/api/v1'+expression+'/?$'),names,access,fn,flags})}
 const out=(r)=>jsonResult(r);
 const session=r=>jsonResult({profile:r.profile,csrfToken:r.csrfToken},200,{'Set-Cookie':r.cookie});
 const redirect=r=>jsonResult(null,302,{Location:r.redirect,...(r.cookie?{'Set-Cookie':r.cookie}:r.cookies?{'Set-Cookie':r.cookies}:{})});
 route('GET','/health','public',()=>out({status:'ok',database:c.dbProvider,demo:c.demo}));
 route('GET','/config','public',()=>out({demo:c.demo,paymentSandbox:true,providers:{google:oauth.enabled('google'),apple:oauth.enabled('apple'),mock:c.demo&&!c.production,vnpay:vnpay.enabled,momo:false,zalopay:false,qr:false}}));
 route('POST','/auth/register','public',async x=>jsonResult(await auth.register(x.body),202),{rate:'auth'});
 route('POST','/auth/request-otp','optional',async x=>jsonResult(await auth.requestOtp(x.body,x.auth),202),{rate:'otp'});
 route('POST','/auth/verify-otp','optional',async x=>out(await auth.verifyOtp(x.body,x.auth)),{rate:'otp'});
 route('POST','/auth/login','public',async x=>session(await auth.login(x.body)),{rate:'auth'});
 route('POST','/auth/reset-password','public',async x=>out(await auth.reset(x.body)),{rate:'auth'});
 route('GET','/auth/oauth/:provider/start','public',x=>redirect(oauth.start(x.params.provider,x.query.terms)),{rate:'auth'});
 for(const m of ['GET','POST'])route(m,'/auth/oauth/:provider/callback','provider',async x=>redirect(await oauth.finish(x.params.provider,m==='POST'?x.body:x.query,x.headers)),{rate:'auth'});
 route('GET','/auth/csrf','auth',x=>out({csrfToken:x.auth.csrfToken}));
 route('POST','/auth/logout','auth',async x=>{const r=await auth.logout(x.auth);return jsonResult({message:r.message},200,{'Set-Cookie':r.cookie})});
 route('POST','/auth/refresh','auth',async x=>session(await auth.refresh(x.auth)));
 route('POST','/auth/change-password','auth',async x=>{const r=await auth.changePassword(x.auth,x.body);return jsonResult({message:r.message},200,{'Set-Cookie':r.cookie})});
 route('GET','/me','auth',x=>out(x.user));
 route('PATCH','/me','auth',async x=>out(await admin.patchProfile(x.user,x.body)));
 route('GET','/me/sessions','auth',async x=>out(await admin.sessions(x.user)));
 route('DELETE','/me/sessions/:sessionId','auth',async x=>out(await admin.revokeSession(x.user,x.params.sessionId)));
 route('GET','/me/favorites','auth',async x=>out(await admin.favorites(x.user)));
 for(const [method,add] of [['PUT',true],['DELETE',false]])route(method,'/me/favorites/:hotelId','auth',async x=>out(await admin.favorite(x.user,x.params.hotelId,add)));
 route('GET','/me/notifications','auth',async x=>out(await admin.notifications(x.user)));
 route('PATCH','/me/notifications/:notificationId/read','auth',async x=>out(await admin.readNotice(x.user,x.params.notificationId)));
 route('GET','/hotels','public',async x=>out(await catalog.hotels(x.query)));
 route('GET','/hotels/:hotelId','public',async x=>out(await catalog.hotel(x.params.hotelId)));
 route('GET','/hotels/:hotelId/room-types','public',async x=>out(await catalog.types(x.params.hotelId,x.query)));
 route('GET','/hotels/:hotelId/reviews','public',async x=>out(await admin.hotelReviews(x.params.hotelId,x.query)));
 route('POST','/bookings/quote','public',async x=>out(await booking.quote(x.body)));
 route('POST','/bookings','auth',async x=>jsonResult(await booking.hold(x.user,x.body,x.key),201));
 route('GET','/bookings','auth',async x=>out(await booking.list(x.user,x.query)));
 route('GET','/bookings/:bookingId','auth',async x=>out(await booking.get(x.user,x.params.bookingId)));
 route('GET','/bookings/:bookingId/cancel-quote','auth',async x=>out(await booking.cancelQuote(x.user,x.params.bookingId)));
 route('POST','/bookings/:bookingId/cancel','auth',async x=>out(await booking.cancel(x.user,x.params.bookingId,x.body)));
 route('GET','/bookings/:bookingId/payments','auth',async x=>out(await booking.payments(x.user,x.params.bookingId)));
 route('POST','/bookings/:bookingId/payments','auth',async x=>{const p=await booking.createPayment(x.user,x.params.bookingId,x.body,x.key);return jsonResult({...p,...(p.provider==='VNPAY'&&p.status==='PENDING'?{checkoutUrl:vnpay.url(p,x.ip)}:{})},201)});
 route('POST','/bookings/:bookingId/payments/:paymentId/mock-result','auth',async x=>out(await booking.mockPayment(x.user,x.params.bookingId,x.params.paymentId,x.body.result)),{rate:'payment'});
 route('GET','/bookings/:bookingId/refunds','auth',async x=>out(await booking.refunds(x.user,x.params.bookingId)));
 route('GET','/payments/webhooks/vnpay','provider',async x=>out(await vnpay.ipn(x.query)));
 route('GET','/payments/vnpay/return','provider',()=>redirect({redirect:vnpay.returnUrl()}));
 route('POST','/payments/webhooks/:provider','provider',()=>fail(503,'PROVIDER_DISABLED','Webhook chưa được cấu hình. Không nhận thanh toán từ client.'));
 route('POST','/bookings/:bookingId/reviews','auth',async x=>jsonResult(await admin.review(x.user,x.params.bookingId,x.body),201));
 route('PATCH','/reviews/:reviewId','auth',async x=>out(await admin.editReview(x.user,x.params.reviewId,x.body)));
 route('POST','/reviews/:reviewId/reports','auth',async x=>out(await admin.reportReview(x.user,x.params.reviewId,x.body)));
 route('POST','/hotel-applications','auth',async x=>jsonResult(await catalog.apply(x.user,x.body),201));
 route('GET','/hotel-applications/mine','auth',async x=>out(await catalog.applications(x.user)));
 route('PATCH','/hotel-applications/:applicationId','auth',async x=>out(await catalog.editApplication(x.user,x.params.applicationId,x.body)));
 route('POST','/hotel-applications/:applicationId/submit','auth',async x=>out(await catalog.submit(x.user,x.params.applicationId)));
 route('GET','/manage/hotels','auth',async x=>out(await catalog.managedHotels(x.user)));
 const mh='/manage/hotels/:hotelId';
 route('PATCH',mh,'auth',async x=>out(await catalog.editHotel(x.user,x.params.hotelId,x.body)));
 route('POST',mh+'/publish','auth',async x=>out(await catalog.publish(x.user,x.params.hotelId)));
 route('GET',mh+'/room-types','auth',async x=>out(await catalog.manageTypes(x.user,x.params.hotelId)));
 route('POST',mh+'/room-types','auth',async x=>jsonResult(await catalog.createType(x.user,x.params.hotelId,x.body),201));
 route('PATCH',mh+'/room-types/:roomTypeId','auth',async x=>out(await catalog.editType(x.user,x.params.hotelId,x.params.roomTypeId,x.body)));
 route('GET',mh+'/rooms','auth',async x=>out(await catalog.rooms(x.user,x.params.hotelId,x.query)));
 route('POST',mh+'/rooms','auth',async x=>jsonResult(await catalog.createRoom(x.user,x.params.hotelId,x.body),201));
 route('PATCH',mh+'/rooms/:roomId','auth',async x=>out(await catalog.editRoom(x.user,x.params.hotelId,x.params.roomId,x.body)));
 route('GET',mh+'/rate-plans','auth',async x=>out(await catalog.plans(x.user,x.params.hotelId)));
 route('GET',mh+'/inventory','auth',async x=>out(await catalog.inventory(x.user,x.params.hotelId,x.query)));
 route('PUT',mh+'/rates','auth',async x=>out(await catalog.rates(x.user,x.params.hotelId,x.body)));
 route('GET',mh+'/blocks','auth',async x=>out(await catalog.blocks(x.user,x.params.hotelId)));
 route('POST',mh+'/blocks','auth',async x=>jsonResult(await catalog.block(x.user,x.params.hotelId,x.body),201));
 route('DELETE',mh+'/blocks/:blockId','auth',async x=>out(await catalog.releaseBlock(x.user,x.params.hotelId,x.params.blockId)));
 route('GET',mh+'/staff','auth',async x=>out(await catalog.employees(x.user,x.params.hotelId)));
 route('POST',mh+'/staff','auth',async x=>out(await catalog.assignStaff(x.user,x.params.hotelId,x.body)));
 route('GET',mh+'/staff-rooms','auth',async x=>out(await catalog.staffAssignments(x.user,x.params.hotelId)));
 route('POST',mh+'/staff-rooms','auth',async x=>jsonResult(await catalog.assignStaffRoom(x.user,x.params.hotelId,x.body),201));
 route('GET',mh+'/bookings','auth',async x=>out(await booking.manageList(x.user,x.params.hotelId,x.query)));
 route('POST',mh+'/bookings/:bookingId/check-in','auth',async x=>out(await booking.checkIn(x.user,x.params.hotelId,x.params.bookingId,x.body)));
 route('POST',mh+'/bookings/:bookingId/no-show','auth',async x=>out(await booking.noShow(x.user,x.params.hotelId,x.params.bookingId,x.body)));
 route('POST',mh+'/bookings/:bookingId/check-out','auth',async x=>out(await booking.checkOut(x.user,x.params.hotelId,x.params.bookingId)));
 route('POST',mh+'/stays/:stayId/incidents','auth',async x=>out(await booking.incident(x.user,x.params.hotelId,x.params.stayId,x.body)));
 route('GET',mh+'/promotions','auth',async x=>out(await catalog.promotions(x.user,x.params.hotelId)));
 route('POST',mh+'/promotions','auth',async x=>jsonResult(await catalog.promotion(x.user,x.params.hotelId,x.body),201));
 route('GET',mh+'/reports','auth',async x=>out(await admin.reports(x.user,x.params.hotelId,x.query)));
 route('GET','/admin/hotel-applications','auth',async x=>out(await catalog.adminApplications(x.user,x.query)));
 route('POST','/admin/hotel-applications/:applicationId/decision','auth',async x=>out(await catalog.decision(x.user,x.params.applicationId,x.body)));
 route('GET','/admin/hotels','auth',async x=>out(await admin.adminHotels(x.user,x.query)));
 route('PATCH','/admin/hotels/:hotelId/status','auth',async x=>out(await admin.setHotelStatus(x.user,x.params.hotelId,x.body)));
 route('GET','/admin/users','auth',async x=>out(await admin.users(x.user,x.query)));
 route('PATCH','/admin/users/:userId/status','auth',async x=>out(await admin.setUserStatus(x.user,x.params.userId,x.body)));
 route('PUT','/admin/users/:userId/roles','auth',async x=>out(await admin.roles(x.user,x.params.userId,x.body)));
 route('GET','/admin/payments','auth',async x=>out(await admin.allPayments(x.user,x.query)));
 route('GET','/admin/refunds','auth',async x=>out(await admin.allRefunds(x.user,x.query)));
 route('POST','/admin/refunds/:refundId/process','auth',async x=>out(await admin.processRefund(x.user,x.params.refundId)));
 route('GET','/admin/reviews','auth',async x=>out(await admin.allReviews(x.user,x.query)));
 route('PATCH','/admin/reviews/:reviewId/status','auth',async x=>out(await admin.moderateReview(x.user,x.params.reviewId,x.body)));
 route('GET','/admin/reports','auth',async x=>out(await admin.reports(x.user,null,x.query)));
 route('GET','/admin/audit-logs','auth',async x=>out(await admin.audits(x.user,x.query)));

 const limits=new Map();
 function rateLimit(ip,kind){const ms=Date.now(),key=ip+':'+kind;let item=limits.get(key);if(!item||item.until<ms){item={count:0,until:ms+60000};limits.set(key,item)}item.count++;assert(item.count<=(kind==='otp'?12:kind==='auth'?20:kind==='payment'?30:240),429,'RATE_LIMIT','Quá nhiều yêu cầu. Vui lòng thử lại sau.');if(limits.size>10000)for(const [k,v] of limits)if(v.until<ms)limits.delete(k)}
 function headersFor(origin){return {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'strict-origin-when-cross-origin','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",...(origin&&c.origins.includes(origin)?{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true','Vary':'Origin'}:{})}}
 async function dispatch(input){
  const requestId=uuid(),headers=input.headers||{},origin=headers.origin,common=headersFor(origin);common['X-Request-ID']=requestId;
  try{
   const url=new URL(input.url,'http://local.invalid'),method=input.method.toUpperCase(),ip=(input.ip||'local').replace(/^::ffff:/,'');
   if(method==='OPTIONS'){assert(!origin||c.origins.includes(origin),403,'ORIGIN_FORBIDDEN','Origin không được phép.');return {status:204,headers:{...common,'Access-Control-Allow-Methods':'GET,POST,PATCH,PUT,DELETE,OPTIONS','Access-Control-Allow-Headers':'Content-Type,X-CSRF-Token,Idempotency-Key','Access-Control-Max-Age':'600'},body:''}}
   const r=routes.find(r=>r.method===method&&r.re.test(url.pathname));assert(r,404,'NOT_FOUND','API không tồn tại.');
   if(r.access!=='provider')assert(!origin||c.origins.includes(origin),403,'ORIGIN_FORBIDDEN','Origin không được phép.');
   rateLimit(ip,r.flags.rate||'api');
   const query=Object.create(null);for(const [k,v] of url.searchParams){assert(!(k in query),400,'DUPLICATE_QUERY','Tham số trùng lặp.');query[k]=v;}
   let body={};const raw=input.rawBody;
   if(raw&&raw.length){assert(raw.length<=65536,413,'BODY_TOO_LARGE','Dữ liệu quá lớn.');try{if(r.access==='provider'&&headers['content-type']?.includes('application/x-www-form-urlencoded')){body=Object.fromEntries(new URLSearchParams(raw.toString()))}else{assert(headers['content-type']?.includes('application/json'),415,'INVALID_CONTENT_TYPE','Chỉ nhận JSON.');body=JSON.parse(raw.toString());assert(body&&typeof body==='object'&&!Array.isArray(body),400,'INVALID_JSON','Dữ liệu JSON không hợp lệ.')}}catch(e){if(e instanceof AppError)throw e;fail(400,'INVALID_JSON','Dữ liệu không hợp lệ.');}}
   const authentication=['auth','optional'].includes(r.access)?await auth.authenticate(headers):null;
   if(r.access==='auth')assert(authentication,401,'AUTH_REQUIRED','Bạn cần đăng nhập.');
   if(authentication&&!['GET','HEAD','OPTIONS'].includes(method))assert(constantEqual(headers['x-csrf-token']||'',authentication.csrfToken),403,'CSRF_INVALID','Phiên xác minh không hợp lệ. Hãy tải lại trang.');
   if(r.access==='optional'&&body.purpose==='CHANGE_EMAIL')assert(authentication,401,'AUTH_REQUIRED','Bạn cần đăng nhập.');
   const m=url.pathname.match(r.re),params=Object.fromEntries(r.names.map((k,i)=>[k,decodeURIComponent(m[i+1])]));
   const result=await r.fn({params,query,body,headers,auth:authentication,user:authentication?.user,key:headers['idempotency-key'],ip});
   return {status:result.status,headers:{...common,...result.headers},body:result.data==null?'':JSON.stringify(result.data)};
  }catch(err){if(!(err instanceof AppError))console.error('[VNHotel]',requestId,err.code||err.name,err.message?.slice(0,100));return {status:err instanceof AppError?err.status:500,headers:common,body:JSON.stringify({code:err instanceof AppError?err.code:'INTERNAL_ERROR',message:err instanceof AppError?err.message:'Có lỗi hệ thống. Vui lòng thử lại.',requestId})}}
 }
 let timer=null,working=false,lastHorizonDay='';
 const worker=async()=>{if(working)return;working=true;try{await booking.expire();const day=new Date(Date.now()+7*3600000).toISOString().slice(0,10);if(lastHorizonDay!==day){await catalog.extendHorizon(c.demo,day);lastHorizonDay=day}const messages=await db.tx(async tx=>{const r=await tx.all("SELECT o.*,b.booking_code,u.email FROM OutboxMessages o JOIN Bookings b ON b.booking_id=o.entity_id JOIN Users u ON u.user_id=b.user_id WHERE o.processed_at IS NULL AND o.attempts<5 AND o.event_type IN ('BOOKING_CONFIRMED','BOOKING_EXPIRED','BOOKING_CANCELLED','BOOKING_NO_SHOW','REFUND_SUCCEEDED') ORDER BY o.message_id");return r.slice(0,20)});for(const m of messages){try{const desc={BOOKING_CONFIRMED:'đã xác nhận (Sandbox)',BOOKING_EXPIRED:'đã hết hạn giữ phòng',BOOKING_CANCELLED:'đã hủy',BOOKING_NO_SHOW:'được ghi nhận không đến',REFUND_SUCCEEDED:'đã xử lý hoàn tiền mô phỏng'}[m.event_type];await auth.mail(m.email,'VNHotel - thông báo đặt phòng','Đơn '+m.booking_code+' '+desc+'.');await db.tx(tx=>tx.run('UPDATE OutboxMessages SET processed_at=? WHERE message_id=?',[new Date().toISOString(),m.message_id]))}catch{await db.tx(tx=>tx.run('UPDATE OutboxMessages SET attempts=attempts+1 WHERE message_id=?',[m.message_id]))}}}catch(e){console.error('Worker:',e.code||e.name)}finally{working=false}};
 if(options.worker!==false){timer=setInterval(worker,60000);timer.unref()}
 return {dispatch,db,booking,catalog,admin,auth,config:c,routeCount:routes.length,routeManifest:routes.map(r=>({method:r.method,path:r.path})),runWorker:worker,async close(){if(timer)clearInterval(timer);await db.close()}};
}
