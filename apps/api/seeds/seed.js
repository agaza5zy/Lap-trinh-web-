import { env } from '../src/config.js'
import { transaction } from '../src/repositories/sql.js'
import argon2 from 'argon2'
export async function seed() {
  const accounts = ['admin', 'desk', 'clean', 'guest1', 'guest2']
  const passwords = accounts.map((u) => env['SEED_' + u.toUpperCase() + '_PASSWORD'])
  if (new Set(passwords).size !== 5 || passwords.some((x) => !x || x.length < 16))
    throw Error('Seed passwords')
  const hashes = await Promise.all(passwords.map((p) => argon2.hash(p)))
  await transaction(async (run) => {
    if (!(await run("select version from schema_migrations where version='001_core.sql'")).length)
      throw Error('Schema')
    if ((await run('select top 1 id from rooms')).length) {
      console.log('Seed present')
      return
    }
    for (const [i, u] of accounts.entries()) {
      await run(
        `insert users(username,email,password_hash,full_name,phone,birth_date,email_verified_at) values(@u,@mail,@hash,@name,'0900000000','2000-01-01',sysutcdatetime()); insert user_roles values(scope_identity(),@role)`,
        {
          u,
          mail: u + '@vnhotel.test',
          hash: hashes[i],
          name: ['Quản trị', 'Lễ tân', 'Buồng phòng', 'An Nhiên', 'Hà My'][i],
          role: ['ADMIN', 'RECEPTIONIST', 'HOUSEKEEPING', 'CUSTOMER', 'CUSTOMER'][i],
        },
      )
    }
    let n = 0
    for (const [code, name, count, cap, price] of [
      ['STAFF', 'Nội bộ', 20, 2, 0],
      ['SGL_STD', 'Đơn thường', 110, 1, 400000],
      ['SGL_DLX', 'Đơn cao cấp', 50, 1, 600000],
      ['DBL_STD', 'Đôi thường', 150, 2, 800000],
      ['DBL_DLX', 'Đôi cao cấp', 70, 2, 1200000],
    ]) {
      const deluxe = code.endsWith('DLX')
      const rooms = Array.from({ length: count }, () => Math.floor(n / 40 + 1) * 100 + (n++ % 40) + 1)
      await run(
        `insert room_types(code,name,capacity,base_price,is_sellable,description,amenities) values(@code,@name,@cap,@price,@sell,@description,@amenities)
declare @id int=scope_identity()
insert rooms(room_type_id,room_number,floor) select @id,value,cast(value as int)/100 from openjson(@rooms)
insert room_images(room_type_id,url,alt) values(@id,@url,@name)`,
        {
          code,
          name,
          cap,
          price,
          sell: price ? 1 : 0,
          description: deluxe
            ? 'Ban công hướng đồi thông, bồn tắm sâu và góc đọc sách bên cửa sổ.'
            : 'Sàn gỗ ấm, khung cửa đón nắng và góc trà nhìn ra vườn.',
          amenities: JSON.stringify([
            'Wi-Fi',
            'TV',
            'Điều hòa',
            ...(deluxe ? ['Bồn tắm', 'Tủ lạnh', 'Ban công'] : []),
          ]),
          rooms: JSON.stringify(rooms),
          url: '/rooms/' + code + '.svg',
        },
      )
    }
    await run(
      "insert services(name,price) values(N'Ăn sáng',100000),(N'Giặt ủi',50000),(N'Đưa đón',250000),(N'Nhà hàng - suất ăn',180000),(N'Spa thư giãn',350000),(N'Dịch vụ phòng',80000)",
    )
    await run(
      "insert supply_history(room_id,effective_on,available) select r.id,'19000101',1 from rooms r join room_types t on t.id=r.room_type_id where t.is_sellable=1",
    )
    console.log('Seed', n)
  })
}
