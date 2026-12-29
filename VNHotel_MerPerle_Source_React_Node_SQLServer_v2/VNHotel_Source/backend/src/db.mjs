import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));
const now=()=>new Date().toISOString();
const normalize=(r)=>r&&Object.fromEntries(Object.entries(r).map(([k,v])=>[k,typeof v==='bigint'?Number(v):v instanceof Date?(k.endsWith('_date')||k==='stay_date'?v.toISOString().slice(0,10):['checkin_time','checkout_time'].includes(k)?v.toISOString().slice(11,16):v.toISOString()):ArrayBuffer.isView(v)&&!Buffer.isBuffer(v)?Buffer.from(v):v]));
const clean=(x)=>x===undefined?null:x instanceof Date?x.toISOString():typeof x==='boolean'?(x?1:0):x;
const keys=(data)=>Object.keys(data).map(k=>{if(!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(k))throw Error('invalid identifier');return k});
const tableName=t=>{if(!/^[A-Za-z][A-Za-z0-9]*$/.test(t))throw Error('invalid table');return t};

function sqliteCtx(db){
  return {
    dialect:'sqlite',
    async all(q,p=[]){return db.prepare(q).all(...p.map(clean)).map(normalize)},
    async one(q,p=[]){return normalize(db.prepare(q).get(...p.map(clean)))||null},
    async run(q,p=[]){const r=db.prepare(q).run(...p.map(clean));return Number(r.changes)},
    async insert(t,data,id){const k=keys(data),q=`INSERT INTO ${tableName(t)} (${k.join(',')}) VALUES (${k.map(()=>'?').join(',')})`;const r=db.prepare(q).run(...k.map(x=>clean(data[x])));return id?Number(r.lastInsertRowid):undefined}
  };
}
function mssqlCtx(conn,sql){
  const request=(q,p)=>{
    const req=conn.request();let i=0;
    const query=q.replace(/\?/g,()=>`@p${i++}`);
    if(i!==p.length)throw Error('SQL parameter count mismatch');
    p.forEach((v,j)=>{
      if(v===undefined||v===null)req.input('p'+j,sql.NVarChar,null);
      else if(Buffer.isBuffer(v)||v instanceof Uint8Array)req.input('p'+j,sql.VarBinary,Buffer.from(v));
      else if(typeof v==='boolean')req.input('p'+j,sql.Bit,v);
      else if(typeof v==='number')req.input('p'+j,Number.isInteger(v)?(Math.abs(v)<=2147483647?sql.Int:sql.BigInt):sql.Decimal(18,6),v);
      else if(v instanceof Date||typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v))req.input('p'+j,sql.DateTime2,new Date(v));
      else if(typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v))req.input('p'+j,sql.Date,new Date(v+'T00:00:00Z'));
      else req.input('p'+j,sql.NVarChar(sql.MAX),String(v));
    });return req.query(query);
  };
  return {dialect:'mssql',
    async all(q,p=[]){return ((await request(q,p)).recordset||[]).map(normalize)},
    async one(q,p=[]){return normalize((await request(q,p)).recordset?.[0])||null},
    async run(q,p=[]){return (await request(q,p)).rowsAffected[0]||0},
    async insert(t,data,id){const k=keys(data),out=id?` OUTPUT INSERTED.[${keys({[id]:1})[0]}]`:'';const r=await request(`INSERT INTO dbo.${tableName(t)} (${k.map(x=>'['+x+']').join(',')})${out} VALUES (${k.map(()=>'?').join(',')})`,k.map(x=>data[x]));return id?Number(r.recordset[0][id]):undefined}
  };
}
export async function openDatabase(c){
  if(c.dbProvider==='sqlite'){
    if(c.sqlitePath!==':memory:')fs.mkdirSync(path.dirname(c.sqlitePath),{recursive:true});
    const db=new DatabaseSync(c.sqlitePath);db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');if(c.sqlitePath!==':memory:')db.exec('PRAGMA journal_mode=WAL;');
    if(!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='Users'").get())db.exec(fs.readFileSync(path.resolve(dir,'../../database/sqlite_schema.sql'),'utf8'));
    let queue=Promise.resolve();
    return {dialect:'sqlite',tx(fn){const work=queue.then(async()=>{db.exec('BEGIN IMMEDIATE');try{const value=await fn(sqliteCtx(db));db.exec('COMMIT');return value}catch(e){db.exec('ROLLBACK');throw e}});queue=work.catch(()=>{});return work},async close(){await queue;db.close()}};
  }
  const {default:sql}=await import('mssql');const pool=await new sql.ConnectionPool(c.sql).connect();
  return {dialect:'mssql',async tx(fn){for(let attempt=0;attempt<3;attempt++){const t=new sql.Transaction(pool);try{await t.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);const v=await fn(mssqlCtx(t,sql));await t.commit();return v}catch(e){try{await t.rollback()}catch{} if((e.number===1205||e.originalError?.info?.number===1205)&&attempt<2){await new Promise(r=>setTimeout(r,30+Math.random()*90));continue}throw e}}},async close(){await pool.close()}};
}
export const utcNow=now;
