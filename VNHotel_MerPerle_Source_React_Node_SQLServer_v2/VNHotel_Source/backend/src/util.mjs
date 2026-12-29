import crypto from 'node:crypto';
import {promisify} from 'node:util';
const pbkdf2=promisify(crypto.pbkdf2);
export class AppError extends Error{constructor(status,code,message){super(message);this.status=status;this.code=code}}
export const fail=(status,code,message)=>{throw new AppError(status,code,message)};
export const assert=(condition,status,code,message)=>{if(!condition)fail(status,code,message)};
export const isStr=(v,min=1,max=500)=>typeof v==='string'&&v.trim().length>=min&&v.length<=max;
export const text=(v,name,min=1,max=500)=>{assert(isStr(v,min,max),422,'INVALID_INPUT',`${name} không hợp lệ.`);return v.trim()};
export const id=v=>{assert((typeof v==='number'||typeof v==='string'&&/^\d+$/.test(v))&&Number.isSafeInteger(Number(v))&&Number(v)>0,422,'INVALID_ID','Mã không hợp lệ.');return Number(v)};
export const integer=(v,name,min=0,max=1000000000000)=>{assert(Number.isSafeInteger(v)&&v>=min&&v<=max,422,'INVALID_INPUT',`${name} không hợp lệ.`);return v};
export const email=v=>{const e=text(v,'Email',3,254).toLowerCase();assert(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e),422,'INVALID_EMAIL','Email không hợp lệ.');return e};
export const sha=v=>crypto.createHash('sha256').update(v).digest();
export const hex=v=>sha(v).toString('hex');
export const hmac=(key,v,algo='sha256')=>crypto.createHmac(algo,key).update(v).digest();
export const random=(bytes=32)=>crypto.randomBytes(bytes).toString('base64url');
export const uuid=()=>crypto.randomUUID();
export const code=(prefix)=>prefix+crypto.randomBytes(12).toString('hex').toUpperCase();
export const now=()=>new Date().toISOString();
export const later=ms=>new Date(Date.now()+ms).toISOString();
export const localDate=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10);
export function validDate(v){return typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&!Number.isNaN(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v}
export function dayAfter(v,n){return new Date(Date.parse(v+'T00:00:00Z')+86400000*n).toISOString().slice(0,10)}
export function nights(start,end,max=30,requireFuture=true){assert(validDate(start)&&validDate(end)&&end>start&&(!requireFuture||start>=localDate()),422,'INVALID_DATES','Ngày lưu trú không hợp lệ.');let count=(Date.parse(end)-Date.parse(start))/86400000;assert(count<=max,422,'INVALID_DATES',`Tối đa ${max} đêm.`);return Array.from({length:count},(_,i)=>dayAfter(start,i))}
export function constantEqual(a,b){if(a==null||b==null)return false;const x=Buffer.isBuffer(a)?a:Buffer.from(a),y=Buffer.isBuffer(b)?b:Buffer.from(b);return x.length===y.length&&crypto.timingSafeEqual(x,y)}
export function canonical(v){if(v===null||typeof v!=='object')return JSON.stringify(v);if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}'}
const ITERS=600000;
export async function passwordHash(p){assert(typeof p==='string'&&p.length>=12&&p.length<=128,422,'INVALID_PASSWORD','Mật khẩu cần từ 12–128 ký tự.');const salt=crypto.randomBytes(16);return ['pbkdf2-sha256',ITERS,salt.toString('base64'),(await pbkdf2(p,salt,ITERS,32,'sha256')).toString('base64')].join('$')}
let dummyHash;
export async function passwordVerify(p,encoded){if(typeof p!=='string'||p.length>128)return false;if(!encoded){dummyHash||=await passwordHash('invalid-user-password');encoded=dummyHash;}const [alg,i,salt,hash]=encoded.split('$');if(alg!=='pbkdf2-sha256'||Number(i)<100000||Number(i)>2000000)return false;const expected=Buffer.from(hash,'base64'),actual=await pbkdf2(p,Buffer.from(salt,'base64'),Number(i),32,'sha256');return constantEqual(actual,expected)}
export function parseCookies(s=''){const out=Object.create(null);for(const part of s.split(';')){const i=part.indexOf('=');if(i>0){try{out[part.slice(0,i).trim()]=decodeURIComponent(part.slice(i+1).trim())}catch{}}}return out}
export const pageOf=(rows,query={})=>{const page=Math.max(1,Math.min(100000,Number(query.page)||1))|0,pageSize=Math.max(1,Math.min(100,Number(query.pageSize)||20))|0;return {items:rows.slice((page-1)*pageSize,page*pageSize),page,pageSize,total:rows.length}};
export function audit(tx,userId,hotelId,action,entityType,entityId,details=null){return tx.insert('AuditLogs',{user_id:userId||null,hotel_id:hotelId||null,action,entity_type:entityType,entity_id:String(entityId),details_redacted:details,created_at:now()})}
export function note(tx,userId,title,message){return tx.insert('Notifications',{user_id:userId,title,message,created_at:now()})}
export const camelDate=v=>typeof v==='string'?v.slice(0,10):v;
