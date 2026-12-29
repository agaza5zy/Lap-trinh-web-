import React,{useState,useEffect,useRef} from 'react';
export const h=React.createElement;
export const Fragment=React.Fragment;
export function useLoad(fn,deps=[]){const [data,setData]=useState(null),[busy,setBusy]=useState(true),[error,setError]=useState(''),[tick,setTick]=useState(0);useEffect(()=>{let valid=true;setBusy(true);setError('');Promise.resolve().then(fn).then(x=>{if(valid)setData(x)}).catch(e=>{if(valid)setError(e.message)}).finally(()=>{if(valid)setBusy(false)});return()=>{valid=false}},[...deps,tick]);return {data,busy,error,reload:()=>setTick(x=>x+1)}}
export function useAction(){const [busy,loading]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');return {busy,error,message,clear:()=>{setError('');setMessage('')},run:async(fn,success)=>{loading(true);setError('');setMessage('');try{const data=await fn();setMessage(success||data?.message||'');return data}catch(e){setError(e.message);return null}finally{loading(false)}}}}
export const field=(label,name,props={})=>h('label',{className:'field',key:name},h('span',null,label),h('input',{name,required:true,...props}));
export const selectField=(label,name,opts,props={})=>h('label',{className:'field',key:name},h('span',null,label),h('select',{name,required:true,...props},...opts.map(o=>h('option',{key:o.value,value:o.value},o.label))));
export const btn=(label,onClick,options={})=>h('button',{type:'button',onClick,className:'btn '+(options.secondary?'secondary ':'')+(options.tiny?'tiny ':'')+(options.danger?'danger':''),disabled:options.disabled,...options.props},label);
export const submit=(label,busy=false)=>h('button',{type:'submit',className:'btn',disabled:busy},busy?'Đang xử lý…':label);
export const box=(children,cls='card')=>h('div',{className:cls},...Array.isArray(children)?children:[children]);
export const badge=(value)=>h('span',{className:'badge '+(['CONFIRMED','COMPLETED','SUCCEEDED','ACTIVE','APPROVED','READY','CHECKED_IN'].includes(value)?'good':['CANCELLED','FAILED','LOCKED','EXPIRED','HIDDEN','REJECTED'].includes(value)?'bad':'neutral')},String(value??'—').replaceAll('_',' '));
export const heading=(small,title,sub)=>h('header',{className:'page-head'},h('div',null,h('div',{className:'eyebrow'},small),h('h1',null,title),sub&&h('p',{className:'muted'},sub)));
export const messages=(x)=>h(Fragment,null,x.error&&h('div',{className:'alert error',role:'alert'},x.error),x.message&&h('div',{className:'alert success',role:'status'},x.message));
export const state=(x,render)=>x.busy&&!x.data?h('div',{className:'loading'},'Đang tải dữ liệu…'):x.error?h('div',{className:'alert error'},x.error,btn('Thử lại',x.reload,{secondary:true,tiny:true})):x.data?render(x.data):h('p',{className:'muted'},'Chưa có dữ liệu.');
export function Table({headers,rows,empty='Chưa có dữ liệu'}){return h('div',{className:'table-wrap'},h('table',null,h('thead',null,h('tr',null,...headers.map((x,i)=>h('th',{key:i},x)))),h('tbody',null,...(rows.length?rows.map((row,i)=>h('tr',{key:i},...row.map((cell,j)=>h('td',{key:j},cell)))):[h('tr',{key:'empty'},h('td',{colSpan:headers.length,className:'empty'},empty))]))))}
export const stats=(values)=>h('div',{className:'stats'},...values.map(([label,value,desc],i)=>h('article',{className:'stat card',key:i},h('p',{className:'muted'},label),h('strong',null,value),desc&&h('small',null,desc))));
export const formData=e=>{e.preventDefault();return Object.fromEntries(new FormData(e.currentTarget))};
export const form=(handler,children,cls='form')=>h('form',{className:cls,onSubmit:handler},...children);
export const stack=(...nodes)=>h('div',{className:'stack'},...nodes);
export const row=(...nodes)=>h('div',{className:'row'},...nodes);
export const grid=(...nodes)=>h('div',{className:'grid'},...nodes);
export const photo=(src,alt,cls='photo')=>h('img',{className:cls,src,alt,loading:'lazy',onError:e=>{if(!e.currentTarget.dataset.fallback){e.currentTarget.dataset.fallback='1';e.currentTarget.src='/hero.png'}}});
export function Pager({data,setPage}){if(!data||data.total<=data.pageSize)return null;return row(btn('Trang trước',()=>setPage(data.page-1),{secondary:true,tiny:true,disabled:data.page<=1}),h('small',null,'Trang '+data.page+' / '+Math.ceil(data.total/data.pageSize)),btn('Trang sau',()=>setPage(data.page+1),{secondary:true,tiny:true,disabled:data.page*data.pageSize>=data.total}))}
export const statuses={PENDING_PAYMENT:'Chờ thanh toán',CONFIRMED:'Đã xác nhận',CHECKED_IN:'Đang lưu trú',CHECKED_OUT:'Đã trả phòng',COMPLETED:'Hoàn thành',CANCELLED:'Đã hủy',EXPIRED:'Hết hạn',NO_SHOW:'Không đến'};
export function BookingStatus({status}){return h('span',{className:'badge '+(['CONFIRMED','COMPLETED','CHECKED_IN'].includes(status)?'good':['CANCELLED','EXPIRED','NO_SHOW'].includes(status)?'bad':'neutral')},statuses[status]||status)}
