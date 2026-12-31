// Share only an in-flight or successful connection. Never cache a rejected promise.
const transientNumbers = new Set([40613, 40197, 40501, 10928, 10929, 49918, 49919, 49920])
const transientCodes = new Set(['ETIMEOUT', 'ESOCKET', 'ECONNCLOSED', 'ENOTOPEN', 'ECONNRESET'])
export function sqlErrorInfo(error) {
  const number = error?.number ?? error?.originalError?.info?.number ?? error?.originalError?.number
  const code = error?.code
  return {
    code: typeof code === 'string' && /^[A-Z0-9_]{1,32}$/.test(code) ? code : 'UNKNOWN',
    number: Number.isInteger(number) ? number : undefined,
  }
}
export function createPoolManager(
  connect,
  { wait = (ms) => new Promise((r) => setTimeout(r, ms)), report = () => {} } = {},
) {
  let current
  async function establish() {
    for (let attempt = 0; ; attempt++) {
      try {
        return await connect()
      } catch (error) {
        const info = sqlErrorInfo(error)
        report(info)
        // Retry connection establishment only, never a request or transaction.
        if (attempt || (!transientNumbers.has(info.number) && !transientCodes.has(info.code)))
          throw error
        await wait(2000)
      }
    }
  }
  async function get() {
    if (!current) {
      const pending = establish()
      current = pending
      // An old failure must not clear a newer pool (e.g. after close()).
      pending.catch(() => {
        if (current === pending) current = undefined
      })
    }
    const pending = current
    const connection = await pending
    if (connection.connected === false && current === pending) current = undefined
    if (connection.connected === false) return get()
    return connection
  }
  async function close() {
    const pending = current
    current = undefined
    if (!pending) return
    const connection = await pending.catch(() => undefined)
    if (connection) await connection.close()
  }
  return { get, close }
}
