import React,{useState,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {HashRouter,useLocation} from 'react-router-dom';
import {api,setCsrf,go} from './api.mjs';
import {h,Fragment,heading,btn} from './shared.mjs';
import {initialSearch,Home,SearchPage,HotelPage,AuthPage,Checkout,PaymentPage,MyBookings,Profile,ApplyHotel} from './customer.mjs';
import {ManagerPortal,AdminPortal} from './portals.mjs';
import './style.css';

const link=(path,label,current)=>h('a',{href:'#'+path,className:current===path?'active':undefined},label);
function App(){
 const path=useLocation().pathname;
 const [user,setUser]=useState(null),[config,setConfig]=useState(null),[busy,setBusy]=useState(true),[error,setError]=useState(''),[search,setSearch]=useState(initialSearch),[selection,setSelection]=useState(null),[next,setNext]=useState('/');
 useEffect(()=>{let live=true;Promise.all([api('/config').then(c=>live&&setConfig(c)).catch(e=>live&&setError(e.message)),api('/me').then(async u=>{await api('/auth/csrf');if(live)setUser(u)}).catch(()=>{})]).finally(()=>live&&setBusy(false));return()=>{live=false}},[]);
 const admin=user?.roles?.includes('SUPER_ADMIN'),staff=!!user?.hotels?.length||admin;
 const logout=async(alreadyRevoked=false)=>{try{if(alreadyRevoked!==true)await api('/auth/logout','POST',{})}catch(e){if(e.status!==401){setError(e.message);return}}setCsrf('');setUser(null);setSelection(null);go('/');};
 function choose(s){setSelection(s);if(user)go('/checkout');else{setNext('/checkout');go('/login')}}
 function loginContinue(){go(next);setNext('/')}
 const secured=(component,allowed=true)=>busy?h('main',{className:'container section'},'Đang xác minh phiên…'):!user?h('main',{className:'container section'},heading('Tài khoản','Vui lòng đăng nhập'),btn('Đăng nhập',()=>{setNext(path);go('/login')})):!allowed?h('main',{className:'container section'},heading('Truy cập','Bạn không có quyền truy cập'),btn('Về trang chủ',()=>go('/'))):component;
 let content;
 const parts=path.split('/').filter(Boolean);
 if(path==='/')content=h(Home,{search,setSearch});
 else if(path==='/hotels')content=h(SearchPage,{search,setSearch});
 else if(parts[0]==='hotel'&&parts[1])content=h(HotelPage,{key:parts[1],id:parts[1],search,setSearch,user,onChoose:choose});
 else if(['/login','/register','/forgot'].includes(path))content=h(AuthPage,{key:path,mode:path.slice(1),config,onLogin:setUser,onContinue:loginContinue});
 else if(path==='/checkout')content=secured(h(Checkout,{selection,user}));
 else if(parts[0]==='payment'&&parts[1])content=secured(h(PaymentPage,{key:parts[1],id:parts[1],config}));
 else if(path==='/bookings')content=secured(h(MyBookings));
 else if(path==='/profile')content=secured(h(Profile,{user,onLogin:setUser,onLogout:logout}));
 else if(path==='/apply')content=secured(h(ApplyHotel));
 else if(parts[0]==='manage')content=secured(h(ManagerPortal,{user,tab:parts[1]}),staff);
 else if(parts[0]==='admin')content=secured(h(AdminPortal,{user,tab:parts[1]}),admin);
 else content=h('main',{className:'container section'},heading('404','Trang không tồn tại'),btn('Trang chủ',()=>go('/')));
 return h(Fragment,null,
 h('header',{className:'site-nav'},h('div',{className:'nav-inner'},h('a',{className:'brand',href:'#/'},h('span',{className:'brand-mark'},'V'),h('span',null,'VNHotel',h('small',null,'DALAT'))),h('nav',{'aria-label':'Điều hướng'},link('/','Trang chủ',path),link('/hotels','Khách sạn',path),user&&link('/bookings','Đặt phòng của tôi',path),staff&&link('/manage/dashboard','Quản lý',path),admin&&link('/admin/dashboard','Super Admin',path)),h('div',{className:'nav-account'},user?h(Fragment,null,h('a',{href:'#/profile',className:'profile-link'},user.fullName),btn('Đăng xuất',logout,{secondary:true,tiny:true})):h(Fragment,null,h('a',{href:'#/register',className:'register-link'},'Đăng ký'),btn('Đăng nhập',()=>go('/login'),{tiny:true}))))),
 error&&h('div',{className:'alert error container',role:'alert'},'Không thể kết nối API: '+error,btn('Tải lại',()=>location.reload(),{tiny:true,secondary:true})),config?.demo&&h('div',{className:'demo-banner'},'MÔI TRƯỜNG DEMO · Dữ liệu mô phỏng · Không thu tiền thật'),
 content,
 h('footer',{className:'footer'},h('div',{className:'container footer-inner'},h('div',null,h('strong',null,'VNHotel'),h('p',null,'Hệ thống quản lý và đặt phòng khách sạn.')),h('div',null,h('a',{href:'#/apply'},'Đăng ký đối tác khách sạn'),h('p',null,'Dự án học tập · Không phải website chính thức của MerPerle.')))));
}
createRoot(document.getElementById('root')).render(h(HashRouter,null,h(App)));
