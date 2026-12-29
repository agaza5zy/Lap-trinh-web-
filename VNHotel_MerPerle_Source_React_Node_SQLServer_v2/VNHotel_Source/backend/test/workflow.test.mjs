import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createApplication} from '../src/app.mjs';
import {loadConfig} from '../src/config.mjs';
import {localDate,dayAfter,uuid,now,sha} from '../src/util.mjs';
import {vnpayCanonical} from '../src/providers.mjs';
let api,hotel,types,customers={},start,end;
const pass='DemoVNHotel!2027';
const base='/api/v1';
async function req(method,path,body,auth,extra={}){
 const headers={'content-type':'application/json',...(auth?{cookie:auth.cookie,'x-csrf-token':auth.csrf}:{}),...extra};
 const response=await api.dispatch({method,url:base+path,headers,rawBody:body===undefined?undefined:Buffer.from(JSON.stringify(body)),ip:'test-'+String(Math.random())});
 const data=response.body?JSON.parse(response.body):null;return {...response,data};
}
async function ok(method,path,body,auth,status=200,extra={}){const r=await req(method,path,body,auth,extra);assert.equal(r.status,status,JSON.stringify(r.data));return r.data}
async function login(username,password=pass){const r=await req('POST','/auth/login',{identifier:username,password});assert.equal(r.status,200,JSON.stringify(r.data));return {cookie:r.headers['Set-Cookie'].split(';')[0],csrf:r.data.csrfToken,profile:r.data.profile}}
function room(code){return types.find(x=>x.code===code)}
function payload(type,startDate=start,endDate=end,quantity=1){return {hotelId:hotel.hotelId,checkIn:startDate,checkOut:endDate,rooms:[{roomTypeId:type.roomTypeId,ratePlanId:type.ratePlans[0].ratePlanId,quantity,adults:quantity,children:0}]}}
async function hold(auth,b,key=uuid()){const quote=await ok('POST','/bookings/quote',b);return ok('POST','/bookings',{...b,expectedTotal:quote.totalAmount,quoteId:quote.quoteId,guests:[{fullName:'Khách kiểm thử',email:'guest@example.invalid'}]},auth,201,{'idempotency-key':key})}
async function pay(auth,b){const p=await ok('POST','/bookings/'+b.bookingId+'/payments',{provider:'MOCK'},auth,201,{'idempotency-key':uuid()});const r=await ok('POST','/bookings/'+b.bookingId+'/payments/'+p.paymentId+'/mock-result',{result:'success'},auth);return {p,r}}
before(async()=>{api=await createApplication(loadConfig({sqlitePath:':memory:',demo:true,showOtp:true,production:false,dbProvider:'sqlite'}),{worker:false});start=dayAfter(localDate(),2);end=dayAfter(start,2);hotel=(await ok('GET','/hotels?checkIn='+start+'&checkOut='+end)).items[0];types=await ok('GET','/hotels/'+hotel.hotelId+'/room-types?checkIn='+start+'&checkOut='+end);for(const role of ['customer','manager','staff','admin'])customers[role]=await login(role)});
after(async()=>api?.close());
test('seed 400 physical rooms, 380 public, 20 internal and no public staff rate',async()=>{
 const r=await ok('GET','/manage/hotels/'+hotel.hotelId+'/reports',undefined,customers.manager);assert.equal(r.physicalRooms,400);assert.equal(r.sellableRooms,380);assert.equal(r.staffRooms,20);assert.equal(types.length,3);assert.deepEqual(types.map(t=>t.capacity),[150,50,180]);
 const staffType=(await ok('GET','/manage/hotels/'+hotel.hotelId+'/room-types',undefined,customers.manager)).find(x=>x.code==='STAFF');
 const invalid={...payload(room('DOUBLE')),rooms:[{...payload(room('DOUBLE')).rooms[0],roomTypeId:staffType.roomTypeId}]};assert.equal((await req('POST','/bookings/quote',invalid)).status,422);
});
test('registration email OTP, invalid OTP, replay, reset password and revoked session',async()=>{
 const email='test@example.invalid',username='testperson',old='OriginalPass!123',newp='ChangedPass!456';
 const r=await ok('POST','/auth/register',{fullName:'Test Person',email,username,password:old,confirmPassword:old,acceptTerms:true},undefined,202);
 assert.match(r.demoOtp,/^\d{6}$/);assert.equal((await req('POST','/auth/login',{identifier:username,password:old})).status,401);
 const wrong=r.demoOtp==='000000'?'111111':'000000';
 assert.equal((await req('POST','/auth/verify-otp',{email,purpose:'REGISTER',otp:wrong})).status,422);
 await ok('POST','/auth/verify-otp',{email,purpose:'REGISTER',otp:r.demoOtp});
 assert.equal((await req('POST','/auth/verify-otp',{email,purpose:'REGISTER',otp:r.demoOtp})).status,422);
 const a=await login(username,old);const x=await ok('POST','/auth/request-otp',{email,purpose:'RESET'},undefined,202);
 const grant=await ok('POST','/auth/verify-otp',{email,purpose:'RESET',otp:x.demoOtp});
 await ok('POST','/auth/reset-password',{resetGrant:grant.resetGrant,newPassword:newp,confirmPassword:newp});
 assert.equal((await req('GET','/me',undefined,a)).status,401);
 assert.equal((await req('POST','/auth/reset-password',{resetGrant:grant.resetGrant,newPassword:newp,confirmPassword:newp})).status,422);
 customers.other=await login(username,newp);
});
test('CSRF and roles enforce server scope',async()=>{
 assert.equal((await req('GET','/admin/users',undefined,customers.customer)).status,403);
 assert.equal((await req('GET','/manage/hotels/'+hotel.hotelId+'/inventory',undefined,customers.staff)).status,403);
 assert.equal((await req('PATCH','/me',{fullName:'New name'},customers.customer,{'x-csrf-token':'wrong'})).status,403);
 assert.equal((await req('GET','/hotels',undefined,undefined,{origin:'https://untrusted.invalid'})).status,403);
});
let paid,late;
test('hold, immutable quote, idempotency, payment and duplicate callback',async()=>{
 const auth=customers.customer,b=payload(room('DOUBLE')),q=await ok('POST','/bookings/quote',b),key=uuid(),body={...b,expectedTotal:q.totalAmount,guests:[{fullName:'Khách test'}]};
 const b1=await ok('POST','/bookings',body,auth,201,{'idempotency-key':key});const b2=await ok('POST','/bookings',body,auth,201,{'idempotency-key':key});assert.equal(b1.bookingId,b2.bookingId);
 assert.equal((await req('POST','/bookings',{...body,specialRequest:'changed'},auth,{'idempotency-key':key})).status,409);
 assert.equal((await req('GET','/bookings/'+b1.bookingId,undefined,customers.other)).status,404);
 const a=await pay(auth,b1);assert.equal(a.r.result,'CONFIRMED');const dup=await ok('POST','/bookings/'+b1.bookingId+'/payments/'+a.p.paymentId+'/mock-result',{result:'success'},auth);assert.equal(dup.result,'DUPLICATE');
 paid=b1;let inv=await ok('GET','/manage/hotels/'+hotel.hotelId+'/inventory?from='+start+'&toExclusive='+end,undefined,customers.manager);assert.equal(inv.filter(x=>x.roomTypeId===room('DOUBLE').roomTypeId&&x.soldQuantity===1&&x.reservedQuantity===0).length,2);
});
test('expiry releases stock once; late capture queues refund and cannot resurrect',async()=>{
 const auth=customers.customer,b=await hold(auth,payload(room('SINGLE_STD')));late=b;
 const p=await ok('POST','/bookings/'+b.bookingId+'/payments',{provider:'MOCK'},auth,201,{'idempotency-key':uuid()});
 await api.db.tx(tx=>tx.run('UPDATE Bookings SET hold_expires_at=? WHERE booking_id=?',[new Date(Date.now()-1000).toISOString(),Number(b.bookingId)]));
 await api.booking.expire();await api.booking.expire();
 const r=await ok('POST','/bookings/'+b.bookingId+'/payments/'+p.paymentId+'/mock-result',{result:'success'},auth);assert.equal(r.result,'REFUND_REQUIRED');assert.equal((await ok('GET','/bookings/'+b.bookingId,undefined,auth)).status,'EXPIRED');
 const rr=await ok('GET','/bookings/'+b.bookingId+'/refunds',undefined,auth);assert.equal(rr.length,1);assert.equal(rr[0].amount,b.totalAmount);
 await ok('POST','/admin/refunds/'+rr[0].refundId+'/process',{},customers.admin);
 assert.equal((await ok('GET','/bookings/'+b.bookingId+'/refunds',undefined,auth))[0].status,'SUCCEEDED');
});
test('parallel hold for last room does not oversell; failed whole request rolls back',async()=>{
 const type=room('SINGLE_PREMIUM'),date=dayAfter(localDate(),10),next=dayAfter(date,1);
 await ok('POST','/manage/hotels/'+hotel.hotelId+'/blocks',{roomTypeId:type.roomTypeId,startDate:date,endDateExclusive:next,quantity:49,reason:'Fixture last room'},customers.manager,201);
 const b=payload(type,date,next),q=await ok('POST','/bookings/quote',b),body={...b,expectedTotal:q.totalAmount,guests:[{fullName:'Race guest'}]};
 const results=await Promise.all([req('POST','/bookings',body,customers.customer,{'idempotency-key':uuid()}),req('POST','/bookings',body,customers.other,{'idempotency-key':uuid()})]);
 assert.deepEqual(results.map(x=>x.status).sort(),[201,409]);const inv=await ok('GET','/manage/hotels/'+hotel.hotelId+'/inventory?from='+date+'&toExclusive='+next,undefined,customers.manager);assert.equal(inv.find(x=>x.roomTypeId===type.roomTypeId).available,0);
});
test('refund quote and cancellation release sold room',async()=>{
 const b=paid,auth=customers.customer;const x=await ok('GET','/bookings/'+b.bookingId+'/cancel-quote',undefined,auth);const y=await ok('POST','/bookings/'+b.bookingId+'/cancel',{reason:'Đổi kế hoạch',acceptedRefundQuote:x.refundAmount},auth);assert.equal(y.status,'CANCELLED');assert.equal((await ok('GET','/bookings/'+b.bookingId+'/refunds',undefined,auth)).length,1);
});
test('check-in actual room, check-out, review once',async()=>{
 const auth=customers.customer,type=room('DOUBLE'),d=localDate(),next=dayAfter(d,1);const b=await hold(auth,payload(type,d,next));await pay(auth,b);const full=await ok('GET','/bookings/'+b.bookingId,undefined,auth);const rooms=await ok('GET','/manage/hotels/'+hotel.hotelId+'/rooms?roomTypeId='+type.roomTypeId+'&status=READY',undefined,customers.staff);const assignment={bookingRoomId:full.rooms[0].bookingRoomId,roomId:rooms.items[0].roomId};
 assert.equal((await ok('POST','/manage/hotels/'+hotel.hotelId+'/bookings/'+b.bookingId+'/check-in',{assignments:[assignment]},customers.staff)).status,'CHECKED_IN');
 assert.equal((await ok('POST','/manage/hotels/'+hotel.hotelId+'/bookings/'+b.bookingId+'/check-out',{},customers.staff)).status,'COMPLETED');
 const review=await ok('POST','/bookings/'+b.bookingId+'/reviews',{rating:5,comment:'Demo test'},auth,201);assert.equal((await ok('GET','/bookings/'+b.bookingId,undefined,auth)).review.reviewId,review.reviewId);await ok('PATCH','/reviews/'+review.reviewId,{rating:4,comment:'Updated demo'},auth);assert.equal((await ok('GET','/bookings/'+b.bookingId,undefined,auth)).review.rating,4);await ok('POST','/reviews/'+review.reviewId+'/reports',{reason:'Demo moderation'},customers.other);
 assert.equal((await req('POST','/bookings/'+b.bookingId+'/reviews',{rating:4},auth)).status,409);
});
test('staff rooms only internal; overlap rejected',async()=>{
 const h=hotel.hotelId,m=customers.manager;
 const types=await ok('GET','/manage/hotels/'+h+'/room-types',undefined,m),t=types.find(x=>x.code==='STAFF');
 const rr=await ok('GET','/manage/hotels/'+h+'/rooms?roomTypeId='+t.roomTypeId,undefined,m);assert.equal(rr.total,20);
 const b={roomId:rr.items[0].roomId,staffUserId:customers.staff.profile.userId,startDate:localDate(),endDate:dayAfter(localDate(),7)};
 await ok('POST','/manage/hotels/'+h+'/staff-rooms',b,m,201);assert.equal((await req('POST','/manage/hotels/'+h+'/staff-rooms',b,m)).status,409);
});
test('multi-hotel approval and scope isolation',async()=>{
 const other=customers.other,admin=customers.admin;
 const a=await ok('POST','/hotel-applications',{name:'Hotel test',city:'Đà Lạt',address:'Địa chỉ mô phỏng'},other,201);
 await ok('POST','/hotel-applications/'+a.applicationId+'/submit',{},other);
 const decision=await ok('POST','/admin/hotel-applications/'+a.applicationId+'/decision',{decision:'APPROVED'},admin);
 assert.equal(decision.status,'APPROVED');const scoped=await ok('GET','/manage/hotels',undefined,other);assert.equal(scoped.length,1);
 assert.equal((await req('GET','/manage/hotels/'+hotel.hotelId+'/room-types',undefined,other)).status,403);
 const hid=decision.hotelId,type=await ok('POST','/manage/hotels/'+hid+'/room-types',{code:'STD',name:'Standard',capacity:3,maxAdults:1,maxChildren:0,isPublic:true},other,201);
 const plans=await ok('GET','/manage/hotels/'+hid+'/rate-plans',undefined,other);
 await ok('PUT','/manage/hotels/'+hid+'/rates',{roomTypeId:type.roomTypeId,ratePlanId:plans[0].ratePlanId,startDate:start,endDateExclusive:end,pricePerNight:500000},other);
 await ok('POST','/manage/hotels/'+hid+'/publish',{},other);assert((await ok('GET','/hotels?checkIn='+start+'&checkOut='+end)).items.some(x=>x.hotelId===hid));
});
test('payment providers disabled unless configured and return cannot confirm',async()=>{
 const b=await hold(customers.customer,payload(room('DOUBLE')));
 assert.equal((await req('POST','/bookings/'+b.bookingId+'/payments',{provider:'MOMO'},customers.customer,{'idempotency-key':uuid()})).status,503);
 assert.equal((await api.dispatch({method:'GET',url:base+'/payments/vnpay/return?vnp_ResponseCode=00',headers:{},ip:'test-return'})).status,302);
 assert.equal((await ok('GET','/bookings/'+b.bookingId,undefined,customers.customer)).status,'PENDING_PAYMENT');
 assert.equal(vnpayCanonical({vnp_B:'two words',vnp_A:'1',vnp_SecureHash:'x'}),'vnp_A=1&vnp_B=two+words');
});
