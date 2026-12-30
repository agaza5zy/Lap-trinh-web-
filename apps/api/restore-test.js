import { execFileSync } from 'node:child_process'
import { env } from './src/config.js'
import { random } from './src/services/core.js'
const db = env.DB_NAME
if (
  !/^VNHotel_Lab_[a-f0-9]{8}_Test$/.test(db) ||
  env.demo ||
  env.DB_WINDOWS !== 'true' ||
  env.DB_SERVER !== '.\\SQLEXPRESS'
)
  throw Error('Only local Windows test database')
const copy = db + '_Restore_' + random().slice(0, 10)
const start = Date.now()
const sql = `
set nocount on
if db_id('${copy}') is not null throw 51000,'Target exists',1;
if not exists(select 1 from [${db}].dbo.schema_migrations where version='001_core.sql') throw 51000,'Unknown DB',1;
declare @file nvarchar(500)=cast(serverproperty('InstanceDefaultBackupPath') as nvarchar(400)) + nchar(92)+N'${copy}.bak'
declare @data nvarchar(500)=cast(serverproperty('InstanceDefaultDataPath') as nvarchar(400))+N'${copy}.mdf'
declare @log nvarchar(500)=cast(serverproperty('InstanceDefaultLogPath') as nvarchar(400))+N'${copy}_log.ldf'
backup database [${db}] to disk=@file with copy_only,checksum
restore verifyonly from disk=@file with checksum
restore database [${copy}] from disk=@file with move N'${db}' to @data, move N'${db}_log' to @log,checksum
dbcc checkdb ([${copy}]) with no_infomsgs
${['rooms', 'users', 'bookings', 'payments', 'refunds', 'room_nights', 'booking_items', 'booking_nightly_rates', 'audit_logs'].map((t) => 'if (select count(*) from [' + db + '].dbo.' + t + ')<>(select count(*) from [' + copy + '].dbo.' + t + ") throw 51000,'Mismatch " + t + "',1;").join('\n')}
if (select count(*) from [${copy}].dbo.rooms)<>400 throw 51000,'Room count',1;
select @file backup_file,'${copy}' restored
`
execFileSync('sqlcmd', ['-S', env.DB_SERVER, '-E', '-C', '-b', '-d', 'master', '-Q', sql], {
  stdio: 'inherit',
})
console.log('Verified in', Date.now() - start, 'ms')
