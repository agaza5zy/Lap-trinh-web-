import fs from 'node:fs/promises'
import { BlobServiceClient } from '@azure/storage-blob'
import sharp from 'sharp'
import { env, root } from '../config.js'
import { check, random } from '../services/core.js'
const local = root + 'apps/api/uploads/'
const container =
  env.STORAGE_PROVIDER === 'azure'
    ? BlobServiceClient.fromConnectionString(env.AZURE_STORAGE_CONNECTION_STRING).getContainerClient(
        'rooms',
      )
    : null
export async function put(buffer, mime) {
  check(
    buffer?.length && buffer.length <= 5242880,
    400,
    'INVALID_IMAGE',
    'Ảnh quá lớn hoặc không hợp lệ',
  )
  const file = random() + '.webp'
  let data
  try {
    const img = sharp(buffer, { limitInputPixels: 24000000, failOn: 'error' })
    const info = await img.metadata()
    if (
      !['jpeg', 'png', 'webp'].includes(info.format) ||
      'image/' + info.format !== mime ||
      info.pages > 1
    )
      throw Error()
    data = await img
      .rotate()
      .resize(1600, 1100, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer()
  } catch {
    check(false, 400, 'INVALID_IMAGE', 'Chọn ảnh JPEG, PNG hoặc WebP hợp lệ')
  }
  if (container)
    await container
      .getBlockBlobClient(file)
      .uploadData(data, { blobHTTPHeaders: { blobContentType: 'image/webp' } })
  else {
    check(!env.demo, 503, 'STORAGE_DISABLED', 'Cần cấu hình Azure Blob')
    await fs.mkdir(local, { recursive: true })
    await fs.writeFile(local + file, data, { flag: 'wx' })
  }
  return file
}
export async function read(file) {
  check(/^[a-f0-9]{64}\.webp$/.test(file), 404, 'NOT_FOUND', 'Không có ảnh')
  try {
    return container
      ? await container.getBlockBlobClient(file).downloadToBuffer()
      : await fs.readFile(local + file)
  } catch {
    check(false, 404, 'NOT_FOUND', 'Không có ảnh')
  }
}
