import { describe, expect, it, vi } from 'vitest'
import { createPoolManager, sqlErrorInfo } from '../src/repositories/sql-pool.js'
const pool = () => ({ connected: true, close: vi.fn(async () => {}) })
const transient = () =>
  Object.assign(new Error('private details'), {
    code: 'ELOGIN',
    originalError: { info: { number: 40613 } },
  })
describe('SQL connection recovery', () => {
  it('retries transient login failure once; concurrent callers share the connection', async () => {
    const connection = pool()
    const connect = vi.fn().mockRejectedValueOnce(transient()).mockResolvedValueOnce(connection)
    const wait = vi.fn(async () => {})
    const report = vi.fn()
    const manager = createPoolManager(connect, { wait, report })
    expect(await Promise.all([manager.get(), manager.get()])).toEqual([connection, connection])
    expect(connect).toHaveBeenCalledTimes(2)
    expect(wait).toHaveBeenCalledWith(2000)
    expect(report).toHaveBeenCalledWith({ code: 'ELOGIN', number: 40613 })
    await manager.close()
  })
  it('recovers on a later request after both attempts fail', async () => {
    const connection = pool()
    const connect = vi
      .fn()
      .mockRejectedValueOnce(transient())
      .mockRejectedValueOnce(transient())
      .mockResolvedValueOnce(connection)
    const manager = createPoolManager(connect, { wait: async () => {} })
    await expect(manager.get()).rejects.toThrow()
    expect(await manager.get()).toBe(connection)
    expect(connect).toHaveBeenCalledTimes(3)
    await manager.close()
  })
  it('does not repeatedly retry permanent login errors', async () => {
    const connect = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('secret'), { code: 'ELOGIN', number: 18456 }))
      .mockResolvedValueOnce(pool())
    const wait = vi.fn()
    const manager = createPoolManager(connect, { wait })
    await expect(manager.get()).rejects.toThrow()
    expect(wait).not.toHaveBeenCalled()
    await manager.get()
    expect(connect).toHaveBeenCalledTimes(2)
    await manager.close()
  })
  it('replaces a disconnected pool and supports explicit close', async () => {
    const first = pool(),
      second = pool(),
      third = pool()
    const connect = vi
      .fn()
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce(second)
      .mockResolvedValueOnce(third)
    const manager = createPoolManager(connect)
    await manager.get()
    first.connected = false
    expect(await manager.get()).toBe(second)
    await manager.close()
    expect(second.close).toHaveBeenCalledTimes(1)
    expect(await manager.get()).toBe(third)
    await manager.close()
  })
  it('does not log private error messages', () => {
    expect(sqlErrorInfo(transient())).toEqual({ code: 'ELOGIN', number: 40613 })
  })
})
