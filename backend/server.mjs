import {createServer} from 'node:http'
import {createHash, timingSafeEqual} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {tuyaSwitch} from './tuya.mjs'

const digest = value => createHash('sha256').update(value).digest()

export function lampServer(token, setPower) {
  const expected = digest('Bearer ' + token)
  let busy = false
  return createServer(async (req, res) => {
    function reply(status, ok = false) {
      res.writeHead(status, {'Content-Type': 'application/json', 'Cache-Control': 'no-store'})
      res.end(JSON.stringify({ok}))
    }
    if (!['/lamp/on', '/lamp/off'].includes(req.url)) return reply(404)
    if (req.method !== 'POST') return reply(405)
    if (!timingSafeEqual(expected, digest(req.headers.authorization || ''))) return reply(401)
    if (busy) return reply(409)
    busy = true
    try {
      await setPower(req.url === '/lamp/on')
      reply(200, true)
    } catch (error) {
      console.error(/^Tuya (code|HTTP) \d+$/.test(error.message) ? error.message : 'Нет подтверждения Tuya')
      reply(502)
    } finally {
      busy = false
    }
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = process.env
  for (const key of ['TUYA_CLIENT_ID','TUYA_CLIENT_SECRET','TUYA_DEVICE_ID','LAMP_TOKEN']) {
    if (!env[key]?.trim()) throw Error('Заполните ' + key)
  }
  if (env.LAMP_TOKEN.length < 32) throw Error('Слишком короткий LAMP_TOKEN')
  lampServer(env.LAMP_TOKEN, tuyaSwitch(env)).listen(8787, '127.0.0.1', () => console.log('Сервер лампы готов'))
}
