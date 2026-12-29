import {assert,fail,id,integer,text,email,nights,localDate,now,later,uuid,code,sha,canonical,constantEqual,pageOf,audit,note} from './util.mjs';
import {requireRole,requireHotel} from './auth.mjs';
const endStates=['EXPIRED','CANCELLED','COMPLETED','NO_SHOW'];
export const bookingView=(b,rooms=[],guests=[])=>({bookingId:String(b.booking_id),bookingCode:b.booking_code,hotelId:String(b.hotel_id),hotelName:b.hotel_name,checkIn:b.checkin_date,checkOut:b.checkout_date,status:b.booking_status,guestCount:b.guest_count,subtotal:Number(b.subtotal),discount:Number(b.discount_amount),totalAmount:Number(b.total_amount),currency:b.currency,holdExpiresAt:b.hold_expires_at,createdAt:b.created_at,rooms,guests,specialRequest:b.special_request});
export const paymentView=p=>({paymentId:String(p.payment_id),paymentCode:p.payment_code,provider:p.provider,amount:Number(p.amount),currency:p.currency,status:p.payment_status,isSandbox:!!p.is_sandbox,createdAt:p.created_at});
export const refundView=r=>({refundId:String(r.refund_id),refundCode:r.refund_code,amount:Number(r.amount),status:r.refund_status,reason:r.reason});
function parseRooms(input){
 assert(Array.isArray(input)&&input.length>0&&input.length<=10,422,'INVALID_ROOMS','Chọn ít nhất một loại phòng.');
 const rows=input.map(r=>({roomTypeId:id(r.roomTypeId),ratePlanId:id(r.ratePlanId),quantity:integer(r.quantity,'Số phòng',1,10),adults:integer(r.adults,'Số người lớn',1,100),children:integer(r.children??0,'Số trẻ em',0,100)}));
 assert(rows.reduce((s,r)=>s+r.quantity,0)<=10&&new Set(rows.map(r=>r.roomTypeId+':'+r.ratePlanId)).size===rows.length,422,'INVALID_ROOMS','Tối đa 10 phòng và không trùng nhóm phòng.');
 return rows.sort((a,b)=>a.roomTypeId-b.roomTypeId||a.ratePlanId-b.ratePlanId);
}
async function bookingRooms(tx,bid){const arr=await tx.all('SELECT b.*,r.room_type_name,r.type_code FROM BookingRooms b JOIN RoomTypes r ON r.room_type_id=b.room_type_id WHERE b.booking_id=? ORDER BY b.booking_room_id',[bid]);return arr.map(r=>({bookingRoomId:String(r.booking_room_id),roomTypeId:String(r.room_type_id),ratePlanId:String(r.rate_plan_id),name:r.room_type_name,code:r.type_code,quantity:r.quantity,adults:r.adults,children:r.children,policy:r.policy_snapshot}));}
async function getBooking(tx,bid){return tx.one('SELECT b.*,h.hotel_name,h.checkin_time FROM Bookings b JOIN Hotels h ON h.hotel_id=b.hotel_id WHERE b.booking_id=?',[bid])}
async function ownBooking(tx,user,bid){requireRole(user,'CUSTOMER','SUPER_ADMIN');const b=await getBooking(tx,bid);assert(b&&String(b.user_id)===user.userId,404,'BOOKING_NOT_FOUND','Không tìm thấy đơn đặt phòng.');return b;}
async function fullBooking(tx,b){const guests=await tx.all('SELECT full_name,contact_email,contact_phone,is_primary FROM BookingGuests WHERE booking_id=? ORDER BY is_primary DESC',[b.booking_id]);const stay=await tx.one('SELECT stay_id,checked_in_at,checked_out_at FROM Stays WHERE booking_id=?',[b.booking_id]);const review=await tx.one('SELECT review_id,rating,comment,status,created_at FROM Reviews WHERE booking_id=?',[b.booking_id]);return {review:review?{reviewId:String(review.review_id),rating:review.rating,comment:review.comment,status:review.status,editable:review.status==='PUBLISHED'&&Date.now()-Date.parse(review.created_at)<7*86400000}:null,...bookingView(b,await bookingRooms(tx,b.booking_id),guests.map(g=>({fullName:g.full_name,email:g.contact_email,phone:g.contact_phone,isPrimary:!!g.is_primary}))),stay:stay?{stayId:String(stay.stay_id),checkedInAt:stay.checked_in_at,checkedOutAt:stay.checked_out_at}:null};}
async function logState(tx,b,status,reason,actor=null){await tx.run('UPDATE Bookings SET booking_status=? WHERE booking_id=?',[status,b.booking_id]);await tx.insert('BookingStatusHistory',{booking_id:b.booking_id,old_status:b.booking_status,new_status:status,changed_by:actor,reason});b.booking_status=status}
async function adjustInventory(tx,bid,mode,fromDate=null){
 const rows=await tx.all('SELECT r.room_type_id,n.stay_date,SUM(r.quantity) AS qty FROM BookingRooms r JOIN BookingRoomNights n ON n.booking_room_id=r.booking_room_id WHERE r.booking_id=? GROUP BY r.room_type_id,n.stay_date ORDER BY r.room_type_id,n.stay_date',[bid]);
 for(const r of rows){if(fromDate&&r.stay_date<fromDate)continue;let affected=0;
  if(mode==='sell')affected=await tx.run('UPDATE RoomTypeInventory SET reserved_quantity=reserved_quantity-?,sold_quantity=sold_quantity+?,updated_at=? WHERE room_type_id=? AND stay_date=? AND reserved_quantity>=?',[r.qty,r.qty,now(),r.room_type_id,r.stay_date,r.qty]);
  else {const bucket=mode==='reserve'?'reserved_quantity':'sold_quantity';affected=await tx.run(`UPDATE RoomTypeInventory SET ${bucket}=${bucket}-?,updated_at=? WHERE room_type_id=? AND stay_date=? AND ${bucket}>=?`,[r.qty,now(),r.room_type_id,r.stay_date,r.qty]);}
  assert(affected===1,500,'INVENTORY_INCONSISTENT','Tồn phòng cần được đối soát.');
 }
}
async function expireOne(tx,b){
 if(b.booking_status==='PENDING_PAYMENT'&&b.hold_expires_at<=now()){
  await adjustInventory(tx,b.booking_id,'reserve');await logState(tx,b,'EXPIRED','Hết hạn giữ chỗ 15 phút');
  await note(tx,b.user_id,'Đơn đã hết hạn',b.booking_code+' đã hết thời gian giữ phòng.');await tx.insert('OutboxMessages',{event_key:'booking-expired-'+b.booking_id,event_type:'BOOKING_EXPIRED',entity_id:b.booking_id});
 }
}
async function expiryBefore(tx,hotelId=null){
 const q='SELECT * FROM Bookings WHERE booking_status=? AND hold_expires_at<=?'+(hotelId?' AND hotel_id=?':'')+' ORDER BY booking_id';
 const args=['PENDING_PAYMENT',now(),...(hotelId?[hotelId]:[])];for(const b of await tx.all(q,args))await expireOne(tx,b);
}
async function quoteTx(tx,b){
 const hotelId=id(b.hotelId),dates=nights(b.checkIn,b.checkOut),requested=parseRooms(b.rooms);
 const hotel=await tx.one("SELECT * FROM Hotels WHERE hotel_id=? AND status='ACTIVE'",[hotelId]);assert(hotel,404,'HOTEL_NOT_FOUND','Khách sạn không khả dụng.');
 const rows=[];const needed=new Map();let subtotal=0,guestCount=0;
 for(const r of requested){
  const type=await tx.one("SELECT * FROM RoomTypes WHERE room_type_id=? AND hotel_id=? AND is_public=1 AND status='ACTIVE'",[r.roomTypeId,hotelId]);assert(type,422,'ROOM_UNAVAILABLE','Loại phòng không được bán hoặc không tồn tại.');assert(r.adults<=r.quantity*type.max_adults&&r.children<=r.quantity*type.max_children&&r.adults>=r.quantity,422,'OCCUPANCY_EXCEEDED','Số khách vượt sức chứa hoặc phòng không có người lớn.');
  const plan=await tx.one('SELECT p.*,c.policy_text,c.free_cancel_hours,c.late_refund_percent FROM RatePlans p JOIN CancellationPolicies c ON c.policy_id=p.policy_id WHERE p.rate_plan_id=? AND p.hotel_id=? AND p.is_active=1',[r.ratePlanId,hotelId]);assert(plan,422,'RATE_UNAVAILABLE','Gói giá không hợp lệ.');
  const rates=await tx.all('SELECT stay_date,price_per_night FROM RoomTypeRates WHERE room_type_id=? AND rate_plan_id=? AND stay_date>=? AND stay_date<? ORDER BY stay_date',[r.roomTypeId,r.ratePlanId,b.checkIn,b.checkOut]);assert(rates.length===dates.length,409,'RATE_UNAVAILABLE','Thiếu giá cho một hoặc nhiều đêm.');
  let rowTotal=0;for(const rate of rates){assert(Number.isSafeInteger(Number(rate.price_per_night))&&Number(rate.price_per_night)>0,500,'INVALID_RATE','Giá chưa hợp lệ.');rowTotal+=Number(rate.price_per_night)*r.quantity;needed.set(r.roomTypeId+':'+rate.stay_date,(needed.get(r.roomTypeId+':'+rate.stay_date)||0)+r.quantity)}
  subtotal+=rowTotal;guestCount+=r.adults+r.children;
  rows.push({...r,name:type.room_type_name,planName:plan.plan_name,policy:plan.policy_text,freeCancelHours:plan.free_cancel_hours,lateRefundPercent:Number(plan.late_refund_percent),nightlyPrices:rates.map(x=>({roomTypeId:String(r.roomTypeId),ratePlanId:String(r.ratePlanId),stayDate:x.stay_date,unitPrice:Number(x.price_per_night),quantity:r.quantity})),rowTotal});
 }
 for(const [k,qty] of needed){const [roomType,d]=k.split(':');const inventory=await tx.one('SELECT total_quantity,reserved_quantity,sold_quantity,blocked_quantity FROM RoomTypeInventory WHERE room_type_id=? AND stay_date=?',[Number(roomType),d]);assert(inventory&&inventory.total_quantity-inventory.reserved_quantity-inventory.sold_quantity-inventory.blocked_quantity>=qty,409,'INSUFFICIENT_INVENTORY','Không đủ phòng trống trong toàn bộ kỳ lưu trú.');}
 let promotion=null,discount=0;
 if(b.promotionCode){const pc=text(b.promotionCode,'Mã ưu đãi',1,40).toUpperCase();promotion=await tx.one('SELECT * FROM Promotions WHERE promotion_code=? AND is_active=1 AND starts_at<=? AND ends_at>? AND (hotel_id IS NULL OR hotel_id=?)',[pc,now(),now(),hotelId]);assert(promotion&&subtotal>=Number(promotion.minimum_order),422,'PROMOTION_INVALID','Mã ưu đãi không áp dụng.');
  let count=await tx.one("SELECT COUNT(*) AS c FROM PromotionUsages p JOIN Bookings b ON b.booking_id=p.booking_id WHERE p.promotion_id=? AND b.booking_status NOT IN ('EXPIRED','CANCELLED')",[promotion.promotion_id]);assert(promotion.usage_limit==null||Number(count.c)<promotion.usage_limit,409,'PROMOTION_LIMIT','Mã ưu đãi đã hết lượt.');
  discount=Math.floor(promotion.discount_type==='PERCENT'?subtotal*Number(promotion.discount_value)/100:Number(promotion.discount_value));if(promotion.maximum_discount!=null)discount=Math.min(discount,Number(promotion.maximum_discount));discount=Math.min(discount,subtotal-1);
 }
 assert(Number.isSafeInteger(subtotal)&&subtotal>0&&subtotal<=9000000000000,422,'INVALID_TOTAL','Giá trị đơn vượt giới hạn.');
 return {hotelId,hotelName:hotel.hotel_name,checkIn:b.checkIn,checkOut:b.checkOut,rows,needed,promotion,subtotal,discount,guestCount,totalAmount:subtotal-discount};
}
function quoteView(q){return {quoteId:uuid(),currency:'VND',hotelId:String(q.hotelId),hotelName:q.hotelName,checkIn:q.checkIn,checkOut:q.checkOut,subtotal:q.subtotal,discount:q.discount,totalAmount:q.totalAmount,nightlyPrices:q.rows.flatMap(x=>x.nightlyPrices),rooms:q.rows.map(({needed,...r})=>r),expiresAt:later(300000),policyText:[...new Set(q.rows.map(x=>x.policy))].join(' | ')}}
async function refundQuote(tx,b){
 if(b.booking_status==='PENDING_PAYMENT')return 0;
 assert(b.booking_status==='CONFIRMED',409,'NOT_CANCELLABLE','Đơn không còn được hủy tự động.');
 const at=Date.parse(b.checkin_date+'T'+String(b.checkin_time||'14:00').slice(0,5)+':00+07:00');assert(Date.now()<at,409,'NOT_CANCELLABLE','Đã đến giờ nhận phòng, liên hệ khách sạn.');
 const rr=await tx.all('SELECT r.quantity,r.free_cancel_hours_snapshot,r.late_refund_percent_snapshot,SUM(n.price_per_night) AS rate FROM BookingRooms r JOIN BookingRoomNights n ON n.booking_room_id=r.booking_room_id WHERE r.booking_id=? GROUP BY r.booking_room_id,r.quantity,r.free_cancel_hours_snapshot,r.late_refund_percent_snapshot',[b.booking_id]);
 let amount=0;for(const r of rr){const percent=at-Date.now()>=r.free_cancel_hours_snapshot*3600000?100:Number(r.late_refund_percent_snapshot);amount+=Number(r.rate)*r.quantity*percent/100;}
 return Math.min(Number(b.total_amount),Math.floor(amount*Number(b.total_amount)/Math.max(1,Number(b.subtotal))));
}
export function createBookingService(db,c){
 return {
  expire:()=>db.tx(tx=>expiryBefore(tx)),
  async quote(b){return db.tx(async tx=>{await expiryBefore(tx,id(b.hotelId));return quoteView(await quoteTx(tx,b))})},
  async hold(user,b,key){
   requireRole(user,'CUSTOMER');assert(typeof key==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key),422,'IDEMPOTENCY_REQUIRED','Yêu cầu Idempotency-Key UUID.');
   const fingerprint=sha(canonical(b)),uid=Number(user.userId);
   return db.tx(async tx=>{
    const prev=await tx.one('SELECT * FROM Bookings WHERE user_id=? AND client_request_id=?',[uid,key]);if(prev){assert(constantEqual(prev.request_fingerprint,fingerprint),409,'IDEMPOTENCY_CONFLICT','Khóa đã dùng với nội dung khác.');await expireOne(tx,prev);return fullBooking(tx,await getBooking(tx,prev.booking_id))}
    const account=await tx.one('SELECT status,email_verified_at FROM Users WHERE user_id=?',[uid]);assert(account?.status==='ACTIVE'&&account.email_verified_at,403,'ACCOUNT_UNVERIFIED','Hãy xác minh tài khoản.');
    await expiryBefore(tx,id(b.hotelId));const q=await quoteTx(tx,b);
    assert(integer(b.expectedTotal,'Tổng tiền',1,9000000000000)===q.totalAmount,409,'PRICE_CHANGED','Giá đã thay đổi. Vui lòng kiểm tra lại.');
    assert(Array.isArray(b.guests)&&b.guests.length>=1&&b.guests.length<=q.guestCount,422,'GUEST_REQUIRED','Nhập thông tin khách lưu trú chính.');
    const guests=b.guests.map(g=>({full_name:text(g.fullName,'Tên khách',2,160),contact_email:g.email?email(g.email):null,contact_phone:g.phone?text(g.phone,'Điện thoại',3,30):null}));
    for(const [k,qty] of q.needed){const [rt,d]=k.split(':');assert(await tx.run('UPDATE RoomTypeInventory SET reserved_quantity=reserved_quantity+?,updated_at=? WHERE room_type_id=? AND stay_date=? AND total_quantity-reserved_quantity-sold_quantity-blocked_quantity>=?',[qty,now(),Number(rt),d,qty])===1,409,'INSUFFICIENT_INVENTORY','Phòng vừa được người khác đặt.');}
    const bid=await tx.insert('Bookings',{booking_code:code('VN-'),hotel_id:q.hotelId,user_id:uid,checkin_date:q.checkIn,checkout_date:q.checkOut,guest_count:q.guestCount,subtotal:q.subtotal,discount_amount:q.discount,booking_status:'PENDING_PAYMENT',hold_expires_at:later(900000),special_request:b.specialRequest?text(b.specialRequest,'Yêu cầu',1,1000):null,client_request_id:key,request_fingerprint:fingerprint,created_at:now()},'booking_id');
    for(const r of q.rows){const rid=await tx.insert('BookingRooms',{hotel_id:q.hotelId,booking_id:bid,room_type_id:r.roomTypeId,rate_plan_id:r.ratePlanId,quantity:r.quantity,adults:r.adults,children:r.children,policy_snapshot:r.policy,free_cancel_hours_snapshot:r.freeCancelHours,late_refund_percent_snapshot:r.lateRefundPercent},'booking_room_id');for(const n of r.nightlyPrices)await tx.insert('BookingRoomNights',{booking_room_id:rid,stay_date:n.stayDate,price_per_night:n.unitPrice});}
    for(let i=0;i<guests.length;i++)await tx.insert('BookingGuests',{booking_id:bid,...guests[i],is_primary:i===0});if(q.promotion)await tx.insert('PromotionUsages',{promotion_id:q.promotion.promotion_id,booking_id:bid,discount_amount:q.discount});
    await tx.insert('BookingStatusHistory',{booking_id:bid,new_status:'PENDING_PAYMENT',changed_by:uid,reason:'Giữ phòng 15 phút'});await note(tx,uid,'Đã giữ phòng','Bạn có 15 phút để hoàn tất thanh toán.');return fullBooking(tx,await getBooking(tx,bid));
   });
  },
  async list(user,query){requireRole(user,'CUSTOMER','SUPER_ADMIN');return db.tx(async tx=>{await expiryBefore(tx);const rows=await tx.all('SELECT b.*,h.hotel_name FROM Bookings b JOIN Hotels h ON h.hotel_id=b.hotel_id WHERE b.user_id=? ORDER BY b.created_at DESC',[Number(user.userId)]);return pageOf(rows.map(b=>bookingView(b)),query)})},
  async get(user,bid){return db.tx(async tx=>{const b=await ownBooking(tx,user,id(bid));await expireOne(tx,b);return fullBooking(tx,b)})},
  async cancelQuote(user,bid){return db.tx(async tx=>{const b=await ownBooking(tx,user,id(bid));await expireOne(tx,b);return {refundAmount:await refundQuote(tx,b),policyText:(await bookingRooms(tx,b.booking_id)).map(x=>x.policy).join(' | ')}})},
  async cancel(user,bid,body){return db.tx(async tx=>{const b=await ownBooking(tx,user,id(bid));await expireOne(tx,b);if(b.booking_status==='CANCELLED')return fullBooking(tx,b);const total=await refundQuote(tx,b);assert(body.acceptedRefundQuote===total,409,'REFUND_QUOTE_CHANGED','Xác nhận lại số tiền hoàn trước khi hủy.');const why=text(body.reason,'Lý do hủy',1,500);
   if(b.booking_status==='PENDING_PAYMENT')await adjustInventory(tx,b.booking_id,'reserve');else await adjustInventory(tx,b.booking_id,'sold',localDate());
   await logState(tx,b,'CANCELLED',why,Number(user.userId));await tx.insert('CancellationRequests',{booking_id:b.booking_id,requested_by:Number(user.userId),reason:why,status:'APPROVED',refund_quote:total,resolved_at:now()});
   if(total>0){const paid=await tx.all("SELECT * FROM Payments WHERE booking_id=? AND payment_status='SUCCEEDED' ORDER BY payment_id",[b.booking_id]);assert(paid.length,500,'PAYMENT_INCONSISTENT','Không tìm thấy giao dịch đã thanh toán.');await tx.insert('Refunds',{payment_id:paid[0].payment_id,refund_code:code('RF-'),amount:total,reason:why,refund_status:'REQUESTED'});}
   await note(tx,b.user_id,'Đã hủy đơn',b.booking_code+' đã được hủy.');await tx.insert('OutboxMessages',{event_key:'booking-cancelled-'+b.booking_id,event_type:'BOOKING_CANCELLED',entity_id:b.booking_id});await audit(tx,Number(user.userId),b.hotel_id,'CANCEL_BOOKING','Booking',b.booking_id);return fullBooking(tx,b);
  })},
  async createPayment(user,bid,body,key){const provider=body.provider;assert(provider==='MOCK'&&c.demo||provider==='VNPAY'&&c.vnpay.tmn&&c.vnpay.secret,503,'PROVIDER_DISABLED','Phương thức này chưa cấu hình Sandbox.');assert(typeof key==='string'&&/^[0-9a-f-]{36}$/i.test(key),422,'IDEMPOTENCY_REQUIRED','Cần Idempotency-Key UUID.');
   const paymentCode='PAY-'+sha(key+':'+user.userId+':'+bid).toString('hex').slice(0,32);
   return db.tx(async tx=>{const b=await ownBooking(tx,user,id(bid));await expireOne(tx,b);const old=await tx.one('SELECT * FROM Payments WHERE payment_code=?',[paymentCode]);if(old){assert(old.provider===provider,409,'IDEMPOTENCY_CONFLICT','Khóa đã dùng cho phương thức khác.');return paymentView(old)}assert(b.booking_status==='PENDING_PAYMENT',409,'NOT_PAYABLE','Đơn không thể thanh toán.');
    const pid=await tx.insert('Payments',{booking_id:b.booking_id,payment_code:paymentCode,provider,amount:b.total_amount,currency:'VND',payment_status:'PENDING',is_sandbox:true},'payment_id');return paymentView(await tx.one('SELECT * FROM Payments WHERE payment_id=?',[pid]));});
  },
  async payments(user,bid){return db.tx(async tx=>{const b=await ownBooking(tx,user,id(bid));return (await tx.all('SELECT * FROM Payments WHERE booking_id=? ORDER BY payment_id DESC',[b.booking_id])).map(paymentView)})},
  async refunds(user,bid){return db.tx(async tx=>{const b=await ownBooking(tx,user,id(bid));return (await tx.all('SELECT r.* FROM Refunds r JOIN Payments p ON p.payment_id=r.payment_id WHERE p.booking_id=? ORDER BY r.refund_id DESC',[b.booking_id])).map(refundView)})},
  async mockPayment(user,bid,paymentId,result){assert(c.demo&&!c.production,403,'DEMO_ONLY','Mock payment chỉ chạy ở môi trường thử nghiệm.');assert(['success','failure'].includes(result),422,'INVALID_RESULT','Chọn kết quả mô phỏng.');
   const p=await db.tx(async tx=>{const b=await ownBooking(tx,user,id(bid));const p=await tx.one("SELECT * FROM Payments WHERE payment_id=? AND booking_id=? AND provider='MOCK'",[id(paymentId),b.booking_id]);assert(p,404,'PAYMENT_NOT_FOUND','Không tìm thấy giao dịch.');return p});
   return this.applyEvent({provider:'MOCK',paymentCode:p.payment_code,eventId:'mock-'+p.payment_id+'-'+result,transactionId:'MOCK-'+p.payment_id,amount:Number(p.amount),currency:'VND',success:result==='success',digest:sha('mock:'+p.payment_id+':'+result)});
  },
  async applyEvent(e){return db.tx(async tx=>{
   const p=await tx.one('SELECT * FROM Payments WHERE payment_code=? AND provider=?',[e.paymentCode,e.provider]);assert(p,404,'PAYMENT_NOT_FOUND','Không tìm thấy giao dịch.');
   const old=await tx.one('SELECT * FROM PaymentWebhookEvents WHERE provider=? AND gateway_event_id=?',[e.provider,e.eventId]);if(old){assert(old.payment_id===p.payment_id&&constantEqual(old.payload_digest,e.digest),409,'WEBHOOK_CONFLICT','Event không nhất quán.');return {result:'DUPLICATE',previous:old.result};}
   const b=await getBooking(tx,p.booking_id);await expireOne(tx,b);let result;
   if(e.amount!==Number(p.amount)||e.amount!==Number(b.total_amount)||e.currency!=='VND'||e.success&&!e.transactionId){if(p.payment_status!=='SUCCEEDED')await tx.run("UPDATE Payments SET payment_status='REVIEW' WHERE payment_id=?",[p.payment_id]);result='REVIEW';}
   else if(p.payment_status==='SUCCEEDED')result='ALREADY_SUCCEEDED';
   else if(!e.success){await tx.run("UPDATE Payments SET payment_status='FAILED' WHERE payment_id=?",[p.payment_id]);result='FAILED';}
   else{
    const other=await tx.one('SELECT payment_id FROM Payments WHERE provider=? AND gateway_transaction_id=?',[e.provider,e.transactionId]);if(other&&other.payment_id!==p.payment_id){await tx.run("UPDATE Payments SET payment_status='REVIEW' WHERE payment_id=?",[p.payment_id]);result='REVIEW';}
    else{
     await tx.run("UPDATE Payments SET payment_status='SUCCEEDED',gateway_transaction_id=?,paid_at=? WHERE payment_id=?",[e.transactionId,now(),p.payment_id]);
     if(b.booking_status==='PENDING_PAYMENT'){
      // Re-check cutoff after acquiring locks; no resurrection of released stock.
      await expireOne(tx,b);
      if(b.booking_status==='PENDING_PAYMENT'){await adjustInventory(tx,b.booking_id,'sell');await logState(tx,b,'CONFIRMED','Thanh toán Sandbox đã xác minh');await tx.insert('OutboxMessages',{event_key:'booking-confirmed-'+b.booking_id,event_type:'BOOKING_CONFIRMED',entity_id:b.booking_id});await note(tx,b.user_id,'Đã xác nhận đặt phòng',b.booking_code+' đã được xác nhận.');result='CONFIRMED';}
     }
     if(!result){await tx.insert('Refunds',{payment_id:p.payment_id,refund_code:code('RF-'),amount:p.amount,reason:'Thanh toán thành công quá hạn hoặc thừa',refund_status:'REQUESTED'});result='REFUND_REQUIRED';}
    }
   }
   await tx.insert('PaymentWebhookEvents',{payment_id:p.payment_id,provider:e.provider,gateway_event_id:e.eventId,event_type:e.success?'SUCCESS':'FAILURE',payload_digest:e.digest,signature_verified:true,result});return {result,bookingStatus:b.booking_status};
  })},
  async manageList(user,hid,query){hid=id(hid);requireHotel(user,hid,'HOTEL_MANAGER','HOTEL_STAFF');return db.tx(async tx=>{await expiryBefore(tx,hid);let rows=await tx.all('SELECT b.*,h.hotel_name FROM Bookings b JOIN Hotels h ON h.hotel_id=b.hotel_id WHERE b.hotel_id=? ORDER BY b.created_at DESC',[hid]);if(query.bookingCode)rows=rows.filter(b=>b.booking_code.toLowerCase().includes(String(query.bookingCode).toLowerCase()));if(query.status)rows=rows.filter(b=>b.booking_status===query.status);const paged=pageOf(rows,query);return {...paged,items:await Promise.all(paged.items.map(b=>fullBooking(tx,b)))}})},
  async noShow(user,hid,bid,body){hid=id(hid);bid=id(bid);requireHotel(user,hid,'HOTEL_MANAGER','HOTEL_STAFF');const reason=text(body.reason,'Lý do không đến',3,500);return db.tx(async tx=>{const b=await getBooking(tx,bid);assert(b&&b.hotel_id===hid,404,'BOOKING_NOT_FOUND','Không tìm thấy đơn của khách sạn.');if(b.booking_status==='NO_SHOW')return fullBooking(tx,b);assert(b.booking_status==='CONFIRMED'&&localDate()>b.checkin_date,409,'NO_SHOW_INVALID','Chỉ ghi nhận không đến từ ngày sau ngày nhận, khi đơn đã xác nhận và chưa check-in.');await adjustInventory(tx,b.booking_id,'sold',localDate());await logState(tx,b,'NO_SHOW',reason,Number(user.userId));await audit(tx,Number(user.userId),hid,'NO_SHOW','Booking',bid,reason);await note(tx,b.user_id,'Không đến nhận phòng',b.booking_code+' được ghi nhận không đến. Liên hệ khách sạn để xem xét hoàn tiền.');await tx.insert('OutboxMessages',{event_key:'booking-no-show-'+b.booking_id,event_type:'BOOKING_NO_SHOW',entity_id:b.booking_id});return fullBooking(tx,b)})},
  async checkIn(user,hid,bid,body){hid=id(hid);bid=id(bid);requireHotel(user,hid,'HOTEL_MANAGER','HOTEL_STAFF');return db.tx(async tx=>{
   const b=await getBooking(tx,bid);assert(b&&b.hotel_id===hid&&b.booking_status==='CONFIRMED',409,'CHECKIN_INVALID','Chỉ nhận phòng cho đơn đã xác nhận của khách sạn.');
   assert(localDate()>=b.checkin_date&&localDate()<b.checkout_date,409,'CHECKIN_DATE','Chưa đến ngày nhận phòng hoặc đã hết kỳ.');
   assert(Array.isArray(body.assignments)&&body.assignments.length>0&&body.assignments.length<=10,422,'ASSIGNMENT_REQUIRED','Chọn phòng vật lý.');
   const groups=await bookingRooms(tx,bid),seen=new Set(),assignments=body.assignments.map(x=>({bookingRoomId:id(x.bookingRoomId),roomId:id(x.roomId)})).sort((a,b)=>a.roomId-b.roomId);
   for(const g of groups)assert(assignments.filter(x=>String(x.bookingRoomId)===g.bookingRoomId).length===g.quantity,422,'ASSIGNMENT_COUNT','Phải gán đủ số phòng mỗi loại.');
   for(const a of assignments){let g=groups.find(x=>x.bookingRoomId===String(a.bookingRoomId));assert(g&&!seen.has(a.roomId),422,'ASSIGNMENT_INVALID','Phòng bị trùng hoặc khác nhóm.');seen.add(a.roomId);
    const room=await tx.one('SELECT r.*,t.is_public FROM Rooms r JOIN RoomTypes t ON t.room_type_id=r.room_type_id WHERE r.room_id=? AND r.hotel_id=?',[a.roomId,hid]);assert(room&&room.is_public&&room.is_active&&String(room.room_type_id)===g.roomTypeId&&room.operational_status==='READY',409,'ROOM_UNAVAILABLE','Phòng vật lý không khả dụng.');
    assert(!await tx.one('SELECT assignment_id FROM RoomAssignments WHERE room_id=? AND released_at IS NULL AND start_date<? AND end_date>?',[a.roomId,b.checkout_date,b.checkin_date]),409,'ROOM_OVERLAP','Phòng đã được gán trong kỳ.');
   }
   const stayId=await tx.insert('Stays',{hotel_id:hid,booking_id:bid,checked_in_at:now(),checkin_by:Number(user.userId)},'stay_id');
   for(const a of assignments){let g=groups.find(x=>x.bookingRoomId===String(a.bookingRoomId));await tx.insert('RoomAssignments',{hotel_id:hid,room_type_id:Number(g.roomTypeId),booking_id:bid,booking_room_id:a.bookingRoomId,room_id:a.roomId,stay_id:stayId,start_date:b.checkin_date,end_date:b.checkout_date});await tx.run("UPDATE Rooms SET operational_status='OCCUPIED' WHERE room_id=?",[a.roomId]);}
   await logState(tx,b,'CHECKED_IN','Lễ tân nhận phòng',Number(user.userId));await audit(tx,Number(user.userId),hid,'CHECK_IN','Booking',bid);return {stayId:String(stayId),bookingId:String(bid),checkedInAt:now(),status:b.booking_status};
  })},
  async checkOut(user,hid,bid){hid=id(hid);bid=id(bid);requireHotel(user,hid,'HOTEL_MANAGER','HOTEL_STAFF');return db.tx(async tx=>{
   const b=await getBooking(tx,bid);assert(b&&b.hotel_id===hid&&b.booking_status==='CHECKED_IN',409,'CHECKOUT_INVALID','Đơn chưa nhận phòng.');const stay=await tx.one('SELECT * FROM Stays WHERE booking_id=?',[bid]);assert(stay,500,'STAY_NOT_FOUND','Không tìm thấy thông tin lưu trú.');
   const rs=await tx.all('SELECT room_id FROM RoomAssignments WHERE stay_id=? AND released_at IS NULL',[stay.stay_id]);for(const r of rs)await tx.run("UPDATE Rooms SET operational_status='CLEANING' WHERE room_id=?",[r.room_id]);await tx.run('UPDATE RoomAssignments SET released_at=? WHERE stay_id=? AND released_at IS NULL',[now(),stay.stay_id]);await tx.run('UPDATE Stays SET checked_out_at=?,checkout_by=? WHERE stay_id=?',[now(),Number(user.userId),stay.stay_id]);await logState(tx,b,'CHECKED_OUT','Lễ tân trả phòng',Number(user.userId));await logState(tx,b,'COMPLETED','Hoàn thành lưu trú',Number(user.userId));await audit(tx,Number(user.userId),hid,'CHECK_OUT','Booking',bid);return {stayId:String(stay.stay_id),bookingId:String(bid),status:b.booking_status,checkedOutAt:now()};
  })},
  async incident(user,hid,sid,body){hid=id(hid);sid=id(sid);requireHotel(user,hid,'HOTEL_MANAGER','HOTEL_STAFF');return db.tx(async tx=>{assert(await tx.one('SELECT stay_id FROM Stays WHERE stay_id=? AND hotel_id=?',[sid,hid]),404,'STAY_NOT_FOUND','Không tìm thấy lưu trú.');await tx.insert('StayIncidents',{stay_id:sid,reported_by:Number(user.userId),description:text(body.description,'Sự cố',1,1000)});return {message:'Đã ghi nhận sự cố.'}})}
 };
}
