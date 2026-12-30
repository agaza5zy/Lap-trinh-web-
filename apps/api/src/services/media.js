import * as queriesSQL from '../repositories/media.js'
import express from 'express'
import { put, read } from '../providers/storage.js'
import { id, check, audit } from './core.js'
import { q, transaction } from '../repositories/sql.js'
export function media(api) {
  api.get('/media/:file', async (r, res) => {
    res.type('image/webp').send(await read(r.params.file))
  })
  api.post(
    '/admin/room-types/:id/images',
    (r, res, next) => {
      check(r.user?.role === 'ADMIN', 403, 'FORBIDDEN', 'Chỉ quản trị viên được tải ảnh')
      next()
    },
    express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '5mb' }),
    async (r, res) => {
      const type = id.parse(r.params.id)
      const [t] = await q(queriesSQL.roomTypeName, { type })
      check(t)
      const file = await put(r.body, r.get('content-type'))
      const url = '/api/v1/media/' + file
      await transaction(async (run) => {
        await run(queriesSQL.addImage, {
          type,
          url,
          alt: t.name,
        })
        await audit(run, r, 'IMAGE', type)
      })
      res.status(201).json({ url })
    },
  )
}
