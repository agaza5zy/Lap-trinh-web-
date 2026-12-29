import express from 'express';
import {createApplication} from './app.mjs';
import {loadConfig} from './config.mjs';
import {staticFile} from './static.mjs';
const c=loadConfig(),api=await createApplication(c),app=express();
app.disable('x-powered-by');
app.use(express.raw({type:()=>true,limit:'64kb'}));
app.use(async(req,res)=>{
 const r=req.path.startsWith('/api/')||req.method==='OPTIONS'?await api.dispatch({method:req.method,url:req.originalUrl,headers:req.headers,rawBody:Buffer.isBuffer(req.body)?req.body:undefined,ip:req.ip}):['GET','HEAD'].includes(req.method)?staticFile(c,req.originalUrl):null;
 if(!r)return res.status(404).json({code:'NOT_FOUND',message:'Không tìm thấy trang.'});
 res.status(r.status);for(const [k,v] of Object.entries(r.headers))res.setHeader(k,v);res.end(req.method==='HEAD'?'':r.body);
});
app.use((error,req,res,next)=>res.status(error.type==='entity.too.large'?413:500).json({code:'REQUEST_ERROR',message:'Yêu cầu không hợp lệ.'}));
const server=app.listen(c.port,c.production?'0.0.0.0':'127.0.0.1',()=>console.log('VNHotel Express: '+c.apiUrl+' | '+c.dbProvider+' | '+(c.demo?'DEMO':'SANDBOX')));
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>server.close(async()=>{await api.close();process.exit(0)}));
