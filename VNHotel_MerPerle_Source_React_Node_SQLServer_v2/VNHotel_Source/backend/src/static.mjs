import fs from 'node:fs';
import path from 'node:path';
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.mjs':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
export function staticFile(c,url){
 const pathname=new URL(url,'http://local.invalid').pathname;
 const dist=path.join(c.projectRoot,'frontend','dist'),demo=path.join(c.projectRoot,'frontend','demo'),pub=path.join(c.projectRoot,'frontend','public');
 const built=fs.existsSync(path.join(dist,'index.html')),base=built?dist:demo;
 if(!built&&!c.demo)return null;
 let rel;try{rel=decodeURIComponent(pathname).replace(/^\/+/, '')}catch{return null}
 if(rel.includes('\\')||rel.split('/').includes('..')||rel.includes('\0'))return null;
 let file=path.resolve(base,rel||'index.html');
 if(!file.startsWith(path.resolve(base)+path.sep)&&file!==path.resolve(base))return null;
 if(!fs.existsSync(file)||!fs.statSync(file).isFile()){const image=path.resolve(pub,rel);if(image.startsWith(path.resolve(pub)+path.sep)&&fs.existsSync(image)&&fs.statSync(image).isFile())file=image;else if(!path.extname(rel))file=path.join(base,'index.html');else return null;}
 if(!fs.existsSync(file))return null;
 return {body:fs.readFileSync(file),status:200,headers:{'Content-Type':mime[path.extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'strict-origin-when-cross-origin','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"}};
}
