import {loadConfig} from './config.mjs';
import {openDatabase} from './db.mjs';
import {seedCatalog,seedAccounts} from './seed.mjs';
const c=loadConfig();const db=await openDatabase(c);try{if(c.dbProvider==='sqlite')await seedCatalog(db);await seedAccounts(db,c);console.log('Đã chuẩn bị tài khoản demo.')}finally{await db.close()}
