import {createHash, createHmac, randomUUID} from 'node:crypto'

export function tuyaLamp({TUYA_CLIENT_ID: id, TUYA_CLIENT_SECRET: secret, TUYA_DEVICE_ID: device}, send = fetch) {
  async function request(method, path, body = '', token = '') {
    const t = String(Date.now())
    const nonce = randomUUID()
    const digest = createHash('sha256').update(body).digest('hex')
    const canonical = [method, digest, '', path].join('\n')
    const sign = createHmac('sha256', secret).update(id + token + t + nonce + canonical).digest('hex').toUpperCase()
    const headers = {client_id: id, t, nonce, sign, sign_method: 'HMAC-SHA256', 'Content-Type': 'application/json'}
    if (token) headers.access_token = token
    const response = await send('https://openapi.tuyaeu.com' + path, {
      method, headers, body: body || undefined, redirect: 'manual', signal: AbortSignal.timeout(6000)
    })
    if (!response.ok) throw Error('Tuya HTTP ' + response.status)
    const data = await response.json()
    if (data.success !== true) throw Error('Tuya code ' + String(data.code).replace(/[^0-9]/g, '').slice(0, 10))
    return data.result
  }

  let token, expires = 0
  async function accessToken() {
    if (Date.now() >= expires || !token) {
      const result = await request('GET', '/v1.0/token?grant_type=1')
      token = result.access_token
      if (!token) throw Error('Tuya token missing')
      expires = Date.now() + (Number(result.expire_time || 0) - 60) * 1000
    }
    return token
  }
  const devicePath = '/v1.0/iot-03/devices/' + encodeURIComponent(device)
  async function readPower() {
    const rows = await request('GET', devicePath + '/status', '', await accessToken())
    return rows.find(row => row.code === 'switch_led')?.value
  }
  async function setPower(power) {
    const path = devicePath + '/commands'
    try {
      const ok = await request('POST', path, JSON.stringify({commands: [{code: 'switch_led', value: power}]}), await accessToken())
      if (ok !== true) throw Error('Tuya command rejected')
    } catch (error) {
      token = undefined
      throw error
    }
  }
  return {setPower, readPower}
}
export function tuyaSwitch(env, send) {
  return tuyaLamp(env, send).setPower
}
