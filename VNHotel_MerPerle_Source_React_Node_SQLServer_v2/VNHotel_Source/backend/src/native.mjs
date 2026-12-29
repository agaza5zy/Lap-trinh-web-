// Dependency-free LOCAL test runner. The normal deployment uses Express server.mjs.
import http from 'node:http';
import {createApplication} from './app.mjs';
import {loadConfig} from './config.mjs';
import {staticFile} from './static.mjs';
const c=loadConfig();
if(c.production||!c.demo||c.dbProvider!=='sqlite')throw Error('Runner native chỉ dùng local SQLite demo. Dùng Express cho triển khai.');
const api=await createApplication(c);
const server=http.createServer(async(req,res)=>{
 try{let chunks=[],size=0;for await(const chunk of req){size+=chunk.length;if(size>65536){res.writeHead(413,{'Content-Type':'application/json'});return res.end('{"code":"BODY_TOO_LARGE"}')}chunks.push(chunk)}
 const r=req.url.startsWith('/api/')||req.method==='OPTIONS'?await api.dispatch({method:req.method,url:req.url,headers:req.headers,rawBody:Buffer.concat(chunks),ip:req.socket.remoteAddress}):['GET','HEAD'].includes(req.method)?staticFile(c,req.url):null;
 if(!r){res.writeHead(404,{'Content-Type':'application/json'});return res.end('{"code":"NOT_FOUND"}')}
 res.writeHead(r.status,r.headers);res.end(req.method==='HEAD'?'':r.body);
 }catch{if(!res.headersSent)res.writeHead(500,{'Content-Type':'application/json'});res.end('{"code":"INTERNAL_ERROR"}')}
});
server.listen(c.port,'127.0.0.1',()=>console.log('VNHotel local demo: http://127.0.0.1:'+c.port+' | demo accounts enabled; no real payments'));
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>server.close(async()=>{await api.close();process.exit(0)}));
