import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createApplication} from '../src/app.mjs';
import {loadConfig} from '../src/config.mjs';
import {localDate,dayAfter,uuid} from '../src/util.mjs';
let app,hotel,types,users={};
const pass='DemoVNHotel!2027';
const d=()=>localDate();
const next=(n=1)=>dayAfter(d(),n);
async function req(method,path,b,a,expected=200,extra={}){
 const r=await app.dispatch({method,url:'/api/v1'+path,headers:{'content-type':'application/json',...(a?{cookie:a.cookie,'x-csrf-token':a.csrf}:{}),...extra},rawBody:b===undefined?undefined:Buffer.from(JSON.stringify(b)),ip:uuid()});
 assert.equal(r.status,expected,r.body);return {data:r.body?JSON.parse(r.body):null,headers:r.headers};
}
const get=async(...args)=>(await req('GET',...args)).data;
async function login(identifier,password=pass,expected=200){const r=await req('POST','/auth/login',{identifier,password},null,expected);return expected===200?{cookie:r.headers['Set-Cookie'].split(';')[0],csrf:r.data.csrfToken,profile:r.data.profile}:r.data}
const type=code=>types.find(t=>t.code===code);
const ep=()=>'/manage/hotels/'+hotel.hotelId;
function selection(t,start=next(5),end=next(7),extra={}){return {hotelId:hotel.hotelId,checkIn:start,checkOut:end,rooms:[{roomTypeId:t.roomTypeId,ratePlanId:t.ratePlans[0].ratePlanId,quantity:1,adults:1,children:0}],...extra}}
async function hold(sel,account=users.customer,expected=201){const q=(await req('POST','/bookings/quote',sel)).data;return (await req('POST','/bookings',{...sel,quoteId:q.quoteId,expectedTotal:q.totalAmount,guests:[{fullName:'Khách kiểm thử thiết kế'}]},account,expected,{'idempotency-key':uuid()})).data}
async function pay(b,account=users.customer){const p=(await req('POST','/bookings/'+b.bookingId+'/payments',{provider:'MOCK'},account,201,{'idempotency-key':uuid()})).data;return (await req('POST','/bookings/'+b.bookingId+'/payments/'+p.paymentId+'/mock-result',{result:'success'},account)).data}
before(async()=>{app=await createApplication(loadConfig({sqlitePath:':memory:',demo:true,showOtp:true,production:false,dbProvider:'sqlite'}),{worker:false});hotel=(await get('/hotels')).items[0];types=await get('/hotels/'+hotel.hotelId+'/room-types');for(const role of ['customer','manager','staff','admin'])users[role]=await login(role)});
after(async()=>app?.close());

test('Design OpenAPI: every declared HTTP operation exists in API dispatcher',()=>{
 const spec=JSON.parse(fs.readFileSync(new URL('../../docs/design-submitted/api/openapi.json',import.meta.url),'utf-8'));
 const actual=new Set(app.routeManifest.map(x=>x.method+' '+x.path.replace(/:([A-Za-z]+)/g,'{$1}')));
 const methods=new Set(['get','post','put','patch','delete','options','head']);
 const contract=Object.entries(spec.paths).flatMap(([path,operations])=>Object.keys(operations).filter(x=>methods.has(x)).map(m=>m.toUpperCase()+' '+path));
 assert(contract.length>=60);assert.deepEqual(contract.filter(x=>!actual.has(x)),[]);console.log('  OpenAPI:',contract.length,'declared operations;',actual.size,'dispatcher operations.');
});
test('TC08/09 search accent-insensitive, full filters, invalid price range and capacity',async()=>{
 const query='?q=Da%20Lat&checkIn='+next(1)+'&checkOut='+next(2)+'&adults=2&rooms=1';
 const r=await get('/hotels'+query);assert.equal(r.total,1);assert.equal(r.items[0].hotelId,hotel.hotelId);assert.equal((await get('/hotels'+query+'&amenity=Wi-Fi')).total,1);
 await req('GET','/hotels?minPrice=9000000&maxPrice=100000',undefined,null,422);
 await req('GET','/hotels?rooms=1.5',undefined,null,422);
 assert.equal((await get('/hotels'+query+'&roomType=SINGLE_STD')).total,0);
});
test('HOTEL/ROOM metadata: manager images, amenities, stars, coordinates; unsafe link rolled back',async()=>{
 const b={starRating:4,latitude:11.94,longitude:108.45,amenities:['Wi-Fi','Điều hòa','Hồ bơi'],images:[{url:'/hero.png',alt:'Ảnh mô phỏng'}]};
 await req('PATCH',ep(),b,users.manager);
 const pub=await get('/hotels/'+hotel.hotelId);assert.equal(pub.starRating,4);assert.equal(pub.images[0].url,'/hero.png');assert(pub.amenities.includes('Hồ bơi'));
 assert.equal((await get('/hotels?stars=4&amenity=Ho%20boi')).total,1);
 await req('PATCH',ep(),{name:'Tên không được lưu',images:[{url:'javascript:alert(1)'}]},users.manager,422);
 assert.equal((await get('/hotels/'+hotel.hotelId)).name,hotel.name);
 await req('PATCH',ep(),{amenities:['Không được phép']},users.customer,403);
 await req('PATCH',ep()+'/room-types/'+type('DOUBLE').roomTypeId,{images:[{url:'/room.png',alt:'Minh họa phòng'}]},users.manager);
 const rows=await get('/hotels/'+hotel.hotelId+'/room-types');assert.equal(rows.find(r=>r.code==='DOUBLE').images[0].url,'/room.png');assert(!rows.some(r=>r.code==='STAFF'));
});
test('TC47 verified email changes only with owner cookie, CSRF and matching OTP',async()=>{
 const target='new-customer@example.invalid',p={email:target,purpose:'CHANGE_EMAIL'};
 await req('POST','/auth/request-otp',p,null,401);
 const r=(await req('POST','/auth/request-otp',p,users.customer,202)).data;assert.match(r.demoOtp,/^\d{6}$/);
 await req('POST','/auth/verify-otp',{...p,otp:r.demoOtp},users.manager,422);
 await req('POST','/auth/verify-otp',{...p,otp:r.demoOtp},users.customer);
 assert.equal((await get('/me',undefined,users.customer)).email,target);
 await req('POST','/auth/verify-otp',{...p,otp:r.demoOtp},users.customer,422);
 await login('customer@example.invalid',pass,401);assert.equal((await login(target)).profile.username,'customer');
});
test('TC10 invalid dates and occupancy rejected before inventory mutation',async()=>{
 const sel=selection(type('SINGLE_STD'));await req('POST','/bookings/quote',{...sel,checkOut:sel.checkIn},null,422);
 await req('POST','/bookings/quote',{...sel,rooms:[{...sel.rooms[0],adults:3}]},null,422);
 assert.equal((await get(ep()+'/inventory?from='+sel.checkIn+'&toExclusive='+sel.checkOut,undefined,users.manager)).filter(x=>x.roomTypeId===type('SINGLE_STD').roomTypeId).every(x=>x.reservedQuantity===0),true);
});
test('TC14 shortage on second night leaves first night unchanged',async()=>{
 const t=type('SINGLE_PREMIUM'),a=next(10),b=next(11),c=next(12);
 await req('POST',ep()+'/blocks',{roomTypeId:t.roomTypeId,startDate:b,endDateExclusive:c,quantity:50,reason:'second-night shortage'},users.manager,201);
 await req('POST','/bookings/quote',selection(t,a,c),null,409);
 const inv=await get(ep()+'/inventory?from='+a+'&toExclusive='+c,undefined,users.manager);
 assert.equal(inv.find(x=>x.roomTypeId===t.roomTypeId&&x.stayDate===a).reservedQuantity,0);
 assert.equal(inv.find(x=>x.roomTypeId===t.roomTypeId&&x.stayDate===b).available,0);
});
test('TC23 stored quote total does not mutate when nightly rate subsequently changes',async()=>{
 const t=type('DOUBLE'),a=next(15),b=next(17),sel=selection(t,a,b),book=await hold(sel);
 await req('PUT',ep()+'/rates',{roomTypeId:t.roomTypeId,ratePlanId:t.ratePlans[0].ratePlanId,startDate:a,endDateExclusive:b,pricePerNight:2700000},users.manager);
 assert.equal((await get('/bookings/'+book.bookingId,undefined,users.customer)).totalAmount,book.totalAmount);
 assert.equal((await req('POST','/bookings/quote',sel)).data.totalAmount,5400000);
});
test('TC35 one remaining promotion use cannot be duplicated, discounts recomputed by server',async()=>{
 const t=type('SINGLE_STD'),s=selection(t,next(20),next(21),{promotionCode:'DESIGN10'});
 await req('POST',ep()+'/promotions',{code:'DESIGN10',type:'PERCENT',value:10,minimumOrder:0,usageLimit:1,startsAt:new Date(Date.now()-10000).toISOString(),endsAt:new Date(Date.now()+86400000).toISOString()},users.manager,201);
 const q=(await req('POST','/bookings/quote',s)).data;assert.equal(q.discount,Math.floor(q.subtotal*.1));
 const b=await hold(s);assert.equal(b.totalAmount,q.totalAmount);
 await req('POST','/bookings/quote',s,null,409);
 const rows=await get(ep()+'/promotions',undefined,users.manager);assert.equal(rows.find(x=>x.code==='DESIGN10').used,1);await req('GET',ep()+'/promotions',undefined,users.customer,403);
});
test('BR42 audited no-show after check-in day; release future unslept inventory exactly once',async()=>{
 const t=type('DOUBLE'),s=selection(t,d(),next(2)),b=await hold(s);await pay(b);
 await req('POST',ep()+'/bookings/'+b.bookingId+'/no-show',{reason:'Khách không đến'},users.staff,409);
 // Isolated fixture simulates the calendar advancing by a day; no production state.
 await app.db.tx(tx=>tx.run('UPDATE Bookings SET checkin_date=? WHERE booking_id=?',[dayAfter(d(),-1),Number(b.bookingId)]));
 const response=(await req('POST',ep()+'/bookings/'+b.bookingId+'/no-show',{reason:'Khách không đến sau ngày nhận'},users.staff)).data;
 assert.equal(response.status,'NO_SHOW');await req('POST',ep()+'/bookings/'+b.bookingId+'/no-show',{reason:'Lặp lại'},users.staff);
 const inv=await get(ep()+'/inventory?from='+d()+'&toExclusive='+next(2),undefined,users.manager);
 assert(inv.filter(x=>x.roomTypeId===t.roomTypeId).every(x=>x.soldQuantity===0));
 const audit=await get('/admin/audit-logs',undefined,users.admin);assert(audit.items.some(x=>x.action==='NO_SHOW'));
});
test('TC36/45 outbox retry after commit does not change booking status',async()=>{
 const t=type('SINGLE_STD'),b=await hold(selection(t,next(25),next(26)));await pay(b);
 const original=app.auth.mail;app.auth.mail=async()=>{throw Error('simulated SMTP unavailable')};
 await app.runWorker();
 const find=()=>app.db.tx(tx=>tx.one('SELECT * FROM OutboxMessages WHERE event_key=?',['booking-confirmed-'+b.bookingId]));
 assert.equal((await find()).attempts,1);assert.equal((await find()).processed_at,null);
 let sent=0;app.auth.mail=async()=>{sent++};await app.runWorker();assert((await find()).processed_at);const count=sent;await app.runWorker();assert.equal(sent,count);app.auth.mail=original;
 assert.equal((await get('/bookings/'+b.bookingId,undefined,users.customer)).status,'CONFIRMED');
});
test('rolling horizon adds only future demo inventory/rates and never STAFF or overwrites existing rate',async()=>{
 const extraDate=next(365);
 const result=await app.catalog.extendHorizon(true,next(1));
 assert.equal(result.inventoryAdded,3);assert.equal(result.ratesAdded,3);
 const r=await get('/hotels/'+hotel.hotelId+'/room-types?checkIn='+extraDate+'&checkOut='+next(366));
 assert.equal(r.length,3);assert(r.every(x=>x.available===x.capacity&&x.ratePlans.length===1));
 const repeat=await app.catalog.extendHorizon(true,next(1));assert.deepEqual(repeat,{inventoryAdded:0,ratesAdded:0});
});
test('finance report uses Vietnam calendar-day boundary for UTC payments',async()=>{
 const b=await hold(selection(type('DOUBLE'),next(29),next(30)));await pay(b);
 const start=next(31),end=next(32),utc=new Date(start+'T00:05:00+07:00').toISOString();
 await app.db.tx(tx=>tx.run("UPDATE Payments SET paid_at=? WHERE booking_id=? AND payment_status='SUCCEEDED'",[utc,Number(b.bookingId)]));
 const report=await get(ep()+'/reports?from='+start+'&toExclusive='+end,undefined,users.manager);
 assert.equal(report.sandboxGross,b.totalAmount);assert.equal(report.isSandbox,true);
});
