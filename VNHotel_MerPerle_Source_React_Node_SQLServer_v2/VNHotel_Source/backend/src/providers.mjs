import crypto from 'node:crypto';
import {assert,fail,random,sha,hmac,constantEqual,canonical,parseCookies,now} from './util.mjs';
const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const googleEndpoints={auth:'https://accounts.google.com/o/oauth2/v2/auth',token:'https://oauth2.googleapis.com/token',jwks:'https://www.googleapis.com/oauth2/v3/certs',iss:['https://accounts.google.com','accounts.google.com']};
const appleEndpoints={auth:'https://appleid.apple.com/auth/authorize',token:'https://appleid.apple.com/auth/token',jwks:'https://appleid.apple.com/auth/keys',iss:['https://appleid.apple.com']};
function appleClientSecret(c){const ts=Math.floor(Date.now()/1000);const s=b64({alg:'ES256',kid:c.keyId})+'.'+b64({iss:c.team,iat:ts,exp:ts+3600,aud:'https://appleid.apple.com',sub:c.id});return s+'.'+crypto.sign('sha256',Buffer.from(s),{key:c.key,dsaEncoding:'ieee-p1363'}).toString('base64url')}
async function jsonFetch(url,options={}){const response=await fetch(url,{...options,signal:AbortSignal.timeout(12000)});assert(response.ok,502,'PROVIDER_ERROR','Nhà cung cấp xác thực trả lỗi.');return response.json()}
const jwksCache=new Map();
async function verifyToken(jwt,clientId,endpoint,nonce){
 assert(typeof jwt==='string'&&jwt.length<20000,401,'INVALID_ID_TOKEN','ID token không hợp lệ.');const parts=jwt.split('.');assert(parts.length===3,401,'INVALID_ID_TOKEN','ID token không hợp lệ.');
 let header,claims;try{header=JSON.parse(Buffer.from(parts[0],'base64url'));claims=JSON.parse(Buffer.from(parts[1],'base64url'))}catch{fail(401,'INVALID_ID_TOKEN','ID token không hợp lệ.')}
 assert(header.alg==='RS256'&&typeof header.kid==='string',401,'INVALID_ID_TOKEN','Thuật toán xác thực không hợp lệ.');let cache=jwksCache.get(endpoint.jwks);if(!cache||cache.until<Date.now()||!cache.keys.find(k=>k.kid===header.kid)){const jwks=await jsonFetch(endpoint.jwks);cache={keys:jwks.keys,until:Date.now()+3600000};jwksCache.set(endpoint.jwks,cache)}
 const key=cache.keys.find(k=>k.kid===header.kid&&k.kty==='RSA');assert(key,401,'UNKNOWN_KEY','Không tìm thấy khóa xác minh.');
 assert(crypto.verify('RSA-SHA256',Buffer.from(parts[0]+'.'+parts[1]),crypto.createPublicKey({key,format:'jwk'}),Buffer.from(parts[2],'base64url')),401,'INVALID_SIGNATURE','Chữ ký ID token không hợp lệ.');
 const ts=Math.floor(Date.now()/1000),aud=Array.isArray(claims.aud)?claims.aud:[claims.aud];assert(endpoint.iss.includes(claims.iss)&&aud.includes(clientId)&&(aud.length===1||claims.azp===clientId)&&(!claims.azp||claims.azp===clientId)&&Number.isFinite(claims.exp)&&claims.exp>ts&&Number.isFinite(claims.iat)&&claims.iat<=ts+60&&claims.nonce===nonce&&typeof claims.sub==='string'&&claims.sub.length<=255,401,'INVALID_CLAIMS','Thông tin ID token không hợp lệ.');
 return {...claims,email_verified:claims.email_verified===true||claims.email_verified==='true'};
}
export function createOAuth(c,auth){
 const states=new Map();
 const enabled=(p)=>p==='google'?!!(c.google.id&&c.google.secret):p==='apple'?!!(c.apple.id&&c.apple.team&&c.apple.keyId&&c.apple.key&&c.apiUrl.startsWith('https://')):false;
 const cookie=(state,provider,clear=false)=>`vn_oauth=${clear?'':state}; Path=/api/v1/auth/oauth/; HttpOnly; SameSite=${provider==='apple'?'None':'Lax'}${c.apiUrl.startsWith('https://')?'; Secure':''}; Max-Age=${clear?0:600}`;
 const callback=p=>c.apiUrl.replace(/\/$/,'')+'/api/v1/auth/oauth/'+p+'/callback';
 return {
  enabled,
  start(provider,terms){assert(enabled(provider),503,'OAUTH_DISABLED','Đăng nhập nhà cung cấp chưa được cấu hình.');assert(terms==='yes',422,'TERMS_REQUIRED','Cần đồng ý điều khoản trước khi tạo tài khoản OAuth.');const endpoint=provider==='google'?googleEndpoints:appleEndpoints,conf=c[provider];
    for(const [k,v] of states)if(v.until<Date.now())states.delete(k);assert(states.size<10000,429,'OAUTH_LIMIT','Vui lòng thử lại.');
    const state=random(),nonce=random(),verifier=random(48);states.set(state,{provider,nonce,verifier,until:Date.now()+600000});
    const search=new URLSearchParams({client_id:conf.id,redirect_uri:callback(provider),response_type:'code',scope:provider==='google'?'openid email profile':'name email',state,nonce});
    if(provider==='google'){search.set('code_challenge',sha(verifier).toString('base64url'));search.set('code_challenge_method','S256');search.set('prompt','select_account')}else search.set('response_mode','form_post');
    return {redirect:endpoint.auth+'?'+search.toString(),cookie:cookie(state,provider)};
  },
  async finish(provider,q,headers){assert(enabled(provider),503,'OAUTH_DISABLED','Nhà cung cấp chưa cấu hình.');const state=q.state,stored=typeof state==='string'?states.get(state):null;assert(stored&&stored.provider===provider&&stored.until>Date.now()&&constantEqual(parseCookies(headers.cookie).vn_oauth||'',state),401,'OAUTH_STATE','Phiên OAuth hết hạn hoặc không hợp lệ.');states.delete(state);
   assert(!q.error&&typeof q.code==='string'&&q.code.length<4096,400,'OAUTH_DENIED','Đăng nhập OAuth chưa hoàn tất.');const conf=c[provider],endpoint=provider==='google'?googleEndpoints:appleEndpoints;
   const body=new URLSearchParams({grant_type:'authorization_code',code:q.code,client_id:conf.id,client_secret:provider==='google'?conf.secret:appleClientSecret(conf),redirect_uri:callback(provider)});if(provider==='google')body.set('code_verifier',stored.verifier);
   const tokens=await jsonFetch(endpoint.token,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body});const claims=await verifyToken(tokens.id_token,conf.id,endpoint,stored.nonce);
   if(provider==='apple'&&q.user){try{const u=JSON.parse(q.user);claims.name=[u.name?.firstName,u.name?.lastName].filter(Boolean).join(' ')}catch{}}
   const session=await auth.oauthSession(provider.toUpperCase(),claims);return {redirect:c.webUrl.replace(/\/$/,'')+'/?oauth=ok',cookies:[session.cookie,cookie('',provider,true)]};
  }
 };
}
const vnEncode=s=>encodeURIComponent(String(s)).replace(/%20/g,'+');
export function vnpayCanonical(p){return Object.keys(p).filter(k=>k.startsWith('vnp_')&&!['vnp_SecureHash','vnp_SecureHashType'].includes(k)&&p[k]!=null&&p[k]!=='').sort().map(k=>vnEncode(k)+'='+vnEncode(p[k])).join('&')}
const vnDate=t=>new Date(t+7*3600000).toISOString().replace(/[-:T]/g,'').slice(0,14);
export function createVnpay(c,booking){
 const enabled=!!(c.vnpay.tmn&&c.vnpay.secret);
 return {enabled,url(payment,ip){
   assert(enabled&&payment.provider==='VNPAY'&&payment.status==='PENDING',503,'PROVIDER_DISABLED','VNPay Sandbox chưa cấu hình hoặc payment không còn chờ.');
   const p={vnp_Version:'2.1.0',vnp_Command:'pay',vnp_TmnCode:c.vnpay.tmn,vnp_Amount:payment.amount*100,vnp_CurrCode:'VND',vnp_TxnRef:payment.paymentCode,vnp_OrderInfo:'Thanh toan VNHotel '+payment.paymentCode,vnp_OrderType:'other',vnp_Locale:'vn',vnp_ReturnUrl:c.apiUrl.replace(/\/$/,'')+'/api/v1/payments/vnpay/return',vnp_IpAddr:ip||'127.0.0.1',vnp_CreateDate:vnDate(Date.now()),vnp_ExpireDate:vnDate(Date.now()+14*60000)};
   const str=vnpayCanonical(p),sig=hmac(c.vnpay.secret,str,'sha512').toString('hex');return 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?'+str+'&vnp_SecureHash='+sig;
  },
  async ipn(q){if(!enabled)return {RspCode:'99',Message:'Sandbox disabled'};const sign=q.vnp_SecureHash,expected=hmac(c.vnpay.secret,vnpayCanonical(q),'sha512').toString('hex');
   if(typeof sign!=='string'||!constantEqual(sign.toLowerCase(),expected)||q.vnp_TmnCode!==c.vnpay.tmn)return {RspCode:'97',Message:'Invalid signature'};
   if(!/^\d+$/.test(q.vnp_Amount||'')||Number(q.vnp_Amount)%100!==0)return {RspCode:'04',Message:'Invalid amount'};
   try{const e={provider:'VNPAY',paymentCode:q.vnp_TxnRef,eventId:'vnp-'+sha(vnpayCanonical(q)).toString('hex'),transactionId:q.vnp_TransactionNo||null,amount:Number(q.vnp_Amount)/100,currency:'VND',success:q.vnp_ResponseCode==='00'&&q.vnp_TransactionStatus==='00',digest:sha(vnpayCanonical(q))};const r=await booking.applyEvent(e);if(r.result==='REVIEW')return {RspCode:'04',Message:'Needs reconciliation'};return {RspCode:r.result==='DUPLICATE'||r.result==='ALREADY_SUCCEEDED'?'02':'00',Message:'Confirm Success'};}catch(err){return {RspCode:err.code==='PAYMENT_NOT_FOUND'?'01':'99',Message:err.code==='PAYMENT_NOT_FOUND'?'Order not found':'Unknown error'}}
  },
  // Browser return is navigation only; payment state comes exclusively from the IPN handler.
  returnUrl:()=>c.webUrl.replace(/\/$/,'')+'/?payment=returned'
 };
}
