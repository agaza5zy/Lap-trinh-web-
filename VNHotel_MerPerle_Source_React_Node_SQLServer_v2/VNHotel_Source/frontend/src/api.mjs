const url=(import.meta.env.VITE_API_BASE_URL||import.meta.env.VITE_API_BASE||'').replace(/\/$/,'');
let csrf='';
export const apiBase=url+'/api/v1';
export const key=()=>crypto.randomUUID();
export function setCsrf(value){csrf=value||''}
export async function api(path,method='GET',body=undefined,idempotency=undefined){
 const r=await fetch(apiBase+path,{method,credentials:'include',headers:{...(body!==undefined?{'Content-Type':'application/json'}:{}),...(csrf?{'X-CSRF-Token':csrf}:{}),...(idempotency?{'Idempotency-Key':idempotency}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
 const data=await r.json().catch(()=>({message:'Không nhận được phản hồi JSON từ backend.'}));
 if(!r.ok){const error=new Error(data.message||'Yêu cầu không thành công.');error.code=data.code;error.status=r.status;throw error}
 if(data.csrfToken)setCsrf(data.csrfToken);return data;
}
export const query=(values)=>new URLSearchParams(Object.entries(values).filter(([,v])=>v!==''&&v!==undefined&&v!==null)).toString();
export const vnd=value=>new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'}).format(Number(value||0));
export const dateLabel=d=>d?new Date(d.slice(0,10)+'T00:00:00Z').toLocaleDateString('vi-VN',{timeZone:'UTC'}):'—';
export const today=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10);
export const plus=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
export const go=path=>{window.location.hash=path;window.scrollTo({top:0,behavior:'instant'})};
