import test from 'node:test'
import assert from 'node:assert/strict'
import {createHmac, createHash} from 'node:crypto'
import {tuyaSwitch} from './tuya.mjs'
import {lampServer} from './server.mjs'
import {sendPower} from '../watch/app-side/power.js'

const env = {TUYA_CLIENT_ID:'example', TUYA_CLIENT_SECRET:'fixture', TUYA_DEVICE_ID:'lamp'}
test('Обе кнопки проходят через HTTP до подписанного запроса в Central Europe', async t => {
  const values = []
  let grants = 0
  const setPower = tuyaSwitch(env, async (url, opts) => {
    const {pathname, search, origin} = new URL(url)
    assert.equal(origin, 'https://openapi.tuyaeu.com')
    const h = opts.headers
    const content = createHash('sha256').update(opts.body ?? '').digest('hex')
    const message = h.client_id + (h.access_token ?? '') + h.t + h.nonce + opts.method + '\n' + content + '\n\n' + pathname + search
    assert.equal(h.sign, createHmac('sha256', 'fixture').update(message).digest('hex').toUpperCase())
    if (opts.method === 'GET') {
      grants++
      assert.equal(pathname + search, '/v1.0/token?grant_type=1')
      return Response.json({success:true, result:{access_token:'session', expire_time:7200}})
    }
    assert.equal(h.access_token, 'session')
    assert.equal(pathname, '/v1.0/iot-03/devices/lamp/commands')
    const [cmd] = JSON.parse(opts.body).commands
    assert.equal(cmd.code, 'switch_led')
    values.push(cmd.value)
    return Response.json({success:true, result:true})
  })
  const server = lampServer('pair-key', setPower)
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => server.close(resolve)))
  const local = 'http://127.0.0.1:' + server.address().port
  const relay = async ({url, ...opts}) => {
    const r = await fetch(local + new URL(url).pathname, opts)
    return {status:r.status, body:await r.text()}
  }
  for (const power of [true,false]) {
    const req = {method:'POWER', power}
    assert.deepEqual(await sendPower(req, k => k === 'origin' ? 'https://lamp.example' : 'pair-key', relay), {ok:true})
  }
  assert.equal((await fetch(local + '/lamp/on', {method:'POST'})).status, 401)
  assert.equal((await fetch(local + '/lamp/on')).status, 405)
  assert.equal((await fetch(local + '/other')).status, 404)
  assert.deepEqual(values, [true,false])
  assert.equal(grants, 1)
})

test('Zepp отклоняет неверную команду и небезопасный адрес до отправки', async () => {
  let calls = 0
  for (const power of [true, 'false']) {
    assert.equal((await sendPower({method:'POWER', power}, () => 'http://example', () => calls++)).ok, false)
  }
  assert.equal(calls, 0)
})

test('Ошибки Tuya и повреждённый ответ не подтверждают команду', async () => {
  const setPower = tuyaSwitch(env, async () => Response.json({success:false, code:1010}))
  await assert.rejects(() => setPower(true), /1010/)
  for (const result of [{status:502}, {status:200, body:'invalid'}, {status:200, body:{ok:false}}]) {
    assert.equal((await sendPower({method:'POWER', power:true}, k => k === 'token' ? 'fixture' : 'https://lamp.example', async () => result)).ok, false)
  }
})
