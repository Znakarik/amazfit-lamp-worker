import {createHash, timingSafeEqual} from 'node:crypto'
import {tuyaLamp} from '../backend/tuya.mjs'

const digest = value => createHash('sha256').update(value).digest()
const reply = (status, ok = false) => Response.json({ok}, {
  status, headers: {'Cache-Control': 'no-store'}
})

export function createWorker(send = fetch) {
  let previousEnv, lamp, busy = false
  return {
    async fetch(request, env) {
      const path = new URL(request.url).pathname
      const checking = path === '/lamp/status'
      if (!checking && path !== '/lamp/on' && path !== '/lamp/off') return reply(404)
      if (request.method !== (checking ? 'GET' : 'POST')) return reply(405)
      if (!env.LAMP_TOKEN || env.LAMP_TOKEN.length < 32) return reply(503)
      if (!timingSafeEqual(digest(request.headers.get('Authorization') || ''), digest('Bearer ' + env.LAMP_TOKEN))) return reply(401)
      if (!env.TUYA_CLIENT_ID || !env.TUYA_CLIENT_SECRET || !env.TUYA_DEVICE_ID) return reply(503)
      if (busy) return reply(409)
      if (env !== previousEnv) {
        lamp = tuyaLamp(env, send)
        previousEnv = env
      }
      busy = true
      try {
        if (checking) {
          const power = await lamp.readPower()
          if (typeof power !== 'boolean') return reply(502)
          return Response.json({ok:true, power}, {headers:{'Cache-Control':'no-store'}})
        }
        await lamp.setPower(path === '/lamp/on')
        return reply(200, true)
      } catch (error) {
        const message = String(error.message)
        const reason = /^Tuya (?:HTTP|code) [0-9]+$/.test(message) ? message :
          /illegal invocation/i.test(message) ? 'fetch binding' :
          /AbortSignal|timeout is not a function/i.test(message) ? 'timeout API' :
          /redirect/i.test(message) ? 'redirect' : error.name
        return Response.json({ok:false, reason}, {status:502, headers:{'Cache-Control':'no-store'}})
      } finally {
        busy = false
      }
    }
  }
}

export default createWorker()
