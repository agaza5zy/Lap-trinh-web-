import path from 'node:path';
import {fileURLToPath} from 'node:url';
const projectRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const env=process.env;
const bool=(v,f=false)=>v===undefined?f:v==='true'||v==='1';
export function loadConfig(overrides={}){
  const production=env.NODE_ENV==='production';
  const c={
    projectRoot,production,port:Number(env.PORT||3000),
    apiUrl:env.PUBLIC_API_URL||'http://localhost:3000',
    origins:(env.FRONTEND_ORIGIN||'http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000').split(',').map(x=>x.trim()).filter(Boolean),
    webUrl:(env.FRONTEND_ORIGIN||'http://localhost:5173').split(',')[0].trim(),
    dbProvider:env.DB_PROVIDER||'sqlite',
    sqlitePath:env.SQLITE_PATH===':memory:'?':memory:':path.resolve(projectRoot,env.SQLITE_PATH||'.data/vnhotel.sqlite'),
    demo:bool(env.DEMO_MODE,!production),showOtp:bool(env.DEMO_SHOW_OTP,!production),
    otpSecret:env.OTP_HMAC_SECRET||'local-otp-secret-not-for-production',
    csrfSecret:env.CSRF_SECRET||'local-csrf-secret-not-for-production',
    cookieCrossSite:bool(env.COOKIE_CROSS_SITE),sessionHours:Number(env.SESSION_HOURS||72),
    adminTotpSecrets:JSON.parse(env.ADMIN_TOTP_SECRETS_JSON||'{}'),
    sql:{server:env.SQL_HOST||'localhost',port:Number(env.SQL_PORT||1433),database:env.SQL_DATABASE||'VNHotel_Dev',user:env.SQL_USER||'',password:env.SQL_PASSWORD||'',options:{encrypt:bool(env.SQL_ENCRYPT,true),trustServerCertificate:bool(env.SQL_TRUST_CERTIFICATE,false),useUTC:true},pool:{max:10,min:0,idleTimeoutMillis:30000}},
    smtp:{host:env.SMTP_HOST||'',port:Number(env.SMTP_PORT||587),secure:bool(env.SMTP_SECURE),user:env.SMTP_USER||'',password:env.SMTP_PASSWORD||'',from:env.SMTP_FROM||''},
    google:{id:env.GOOGLE_CLIENT_ID||'',secret:env.GOOGLE_CLIENT_SECRET||''},
    apple:{id:env.APPLE_CLIENT_ID||'',team:env.APPLE_TEAM_ID||'',keyId:env.APPLE_KEY_ID||'',key:env.APPLE_PRIVATE_KEY?.replace(/\\n/g,'\n')||''},
    vnpay:{tmn:env.VNPAY_TMN_CODE||'',secret:env.VNPAY_HASH_SECRET||''},
    ...overrides
  };
  if(!['sqlite','mssql'].includes(c.dbProvider))throw Error('DB_PROVIDER phải là sqlite hoặc mssql.');
  if(c.production&&(c.demo||c.showOtp||c.dbProvider!=='mssql'||!c.apiUrl.startsWith('https://')||c.origins.some(x=>!x.startsWith('https://'))||[c.otpSecret,c.csrfSecret].some(x=>x.length<32||/local-|replace-for/i.test(x))||!c.smtp.host||!c.smtp.from))throw Error('Cấu hình production không an toàn: yêu cầu SQL Server, HTTPS, SMTP, secret mạnh và DEMO_MODE=false, DEMO_SHOW_OTP=false.');
  return c;
}
