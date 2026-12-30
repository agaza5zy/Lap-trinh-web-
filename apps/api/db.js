import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { env as e, root } from './src/config.js'
import { create, transaction, close } from './src/repositories/sql.js'
import { seed } from './seeds/seed.js'
const dir = root + 'apps/api/migrations/'
try {
  if (process.argv[2] === 'migrate') {
    await create()
    await transaction(async (run) => {
      await run(
        "IF OBJECT_ID('schema_migrations') IS NULL BEGIN IF EXISTS(select 1 from sys.tables where is_ms_shipped=0) THROW 51001,'Unknown database',1; CREATE TABLE schema_migrations(version varchar(100) primary key,digest char(64) not null,applied_at datetime2 default sysutcdatetime()); END",
      )
      for (const version of fs.readdirSync(dir).sort()) {
        const sql = fs
          .readFileSync(dir + version, 'utf8')
          .replaceAll('\r', '')
          .trim()
        const digest = createHash('sha256').update(sql).digest('hex')
        const [old] = await run('select digest from schema_migrations where version=@version', {
          version,
        })
        if (old && old.digest !== digest) throw Error('Changed ' + version)
        if (!old) {
          await run(sql)
          await run('insert schema_migrations(version,digest) values(@version,@digest)', {
            version,
            digest,
          })
        }
        console.log(version, 'OK')
      }
    })
  } else if (
    process.argv[2] === 'seed' &&
    !e.demo &&
    e.NODE_ENV !== 'production' &&
    e.SEED_CONFIRM === e.DB_NAME.replace(/_Test$/, '')
  )
    await seed()
  else throw Error('Seed refused')
} finally {
  await close()
}
