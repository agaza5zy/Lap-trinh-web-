import { env as e } from '../config.js'
import { createRequire } from 'node:module'
import { createPoolManager, sqlErrorInfo } from './sql-pool.js'
const win = e.DB_WINDOWS === 'true'
const sql = createRequire(import.meta.url)(win ? 'mssql/msnodesqlv8' : 'mssql')
async function connect(database) {
  const connection = new sql.ConnectionPool({
    server: e.DB_SERVER,
    database,
    pool: { max: 20 },
    ...(win
      ? {
          connectionString:
            'Driver={ODBC Driver 17 for SQL Server};Server=' +
            e.DB_SERVER +
            ';Database=' +
            database +
            ';Trusted_Connection=yes;TrustServerCertificate=yes;',
          options: { trustedConnection: true },
        }
      : {
          port: +e.DB_PORT,
          user: e.DB_USER,
          password: e.DB_PASSWORD,
          options: { encrypt: true, trustServerCertificate: !e.demo && e.DB_TRUST_CERT === 'true' },
        }),
  })
  connection.on('error', (error) => {
    if (!e.VITEST) console.warn('VNHotel SQL pool error', sqlErrorInfo(error))
  })
  try {
    return await connection.connect()
  } catch (error) {
    await connection.close().catch(() => {})
    throw error
  }
}
const manager = createPoolManager(() => connect(e.DB_NAME), {
  report: (info) => {
    if (!e.VITEST) console.warn('VNHotel SQL connect failed', info)
  },
})
export const db = manager.get
export const close = manager.close
export async function create() {
  if (e.demo) return
  const master = await connect('master')
  try {
    await master
      .request()
      .query("IF DB_ID('" + e.DB_NAME + "') IS NULL CREATE DATABASE [" + e.DB_NAME + ']')
  } finally {
    await master.close()
  }
}
function runner(conn) {
  return async function query(text, params = {}) {
    const req = conn.request()
    for (const [k, v] of Object.entries(params))
      req.input(
        k,
        typeof v === 'string'
          ? sql.NVarChar(v.length > 3900 ? sql.MAX : 4000)
          : typeof v === 'number'
            ? sql.BigInt
            : sql.NVarChar(4000),
        typeof v === 'boolean' ? Number(v) : (v ?? null),
      )
    const r = await req.query(text)
    return r.recordset || []
  }
}
export async function q(...args) {
  return runner(await db())(...args)
}
// Bound local contention before occupying ODBC workers. SQL locks still coordinate processes.
let tail = Promise.resolve()
export function transaction(fn) {
  const current = tail.then(() => execute(fn))
  tail = current.catch(() => {})
  return current
}
async function execute(fn) {
  const t = (await db()).transaction()
  await t.begin()
  try {
    const run = runner(t)
    await run(
      "DECLARE @rc int; EXEC @rc=sys.sp_getapplock @Resource='VNHotel:inventory',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=5000; IF @rc<0 THROW 51000,'LOCK_TIMEOUT',1;",
    )
    const value = await fn(run)
    await t.commit()
    return value
  } catch (err) {
    await t.rollback().catch(() => {})
    throw err
  }
}
