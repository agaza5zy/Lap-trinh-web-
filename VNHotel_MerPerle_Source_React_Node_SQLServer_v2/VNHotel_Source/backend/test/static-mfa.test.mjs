import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadConfig} from '../src/config.mjs';
import {staticFile} from '../src/static.mjs';
import {totpStep} from '../src/auth.mjs';
test('offline demo serves actual HTML, JavaScript, stylesheet, and image',()=>{
 const c=loadConfig({demo:true,production:false});
 for(const [path,type] of [['/','text/html'],['/demo.mjs','application/javascript'],['/style.css','text/css'],['/hero.png','image/png'],['/room.png','image/png']]){const r=staticFile(c,path);assert.equal(r.status,200);assert(r.headers['Content-Type'].includes(type));assert(r.body.length>100)}
 assert.equal(staticFile(c,'/missing.css'),null);assert.equal(staticFile(c,'/%2e%2e%2fpackage.json'),null);
});
test('administrator TOTP standard test vector and invalid codes',()=>{
 const secret='GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'; // public RFC 6238 example, never use in real accounts
 assert.equal(totpStep(secret,'287082',59000),1);
 assert.equal(totpStep(secret,'000000',59000),null);
 assert.equal(totpStep('SHORT','287082',59000),null);
});
