import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorker} from './worker.mjs'

test('Worker authorizes both Zepp commands and returns Tuya acceptance', async () => {
  const values = []
  const env = {LAMP_TOKEN:'x'.repeat(48), TUYA_CLIENT_ID:'test', TUYA_CLIENT_SECRET:'fixture', TUYA_DEVICE_ID:'fixture-lamp'}
  const worker = createWorker(async (url, opts) => {
    if (opts.method === 'GET') return Response.json({success:true, result:{access_token:'fixture-session', expire_time:7200}})
    assert.equal(url, 'https://openapi.tuyaeu.com/v1.0/iot-03/devices/fixture-lamp/commands')
    const [command] = JSON.parse(opts.body).commands
    assert.equal(command.code, 'switch_led')
    values.push(command.value)
    return Response.json({success:true, result:true})
  })
  const req = (path, method, token) => new Request('https://example.test' + path, {method, headers:{Authorization:'Bearer ' + token}})
  assert.equal((await worker.fetch(req('/lamp/on','POST','wrong'),env)).status,401)
  assert.equal((await worker.fetch(req('/lamp/on','GET',env.LAMP_TOKEN),env)).status,405)
  assert.equal((await worker.fetch(req('/secret','POST',env.LAMP_TOKEN),env)).status,404)
  for (const path of ['/lamp/on','/lamp/off']) {
    const response = await worker.fetch(req(path,'POST',env.LAMP_TOKEN),env)
    assert.equal(response.status,200)
    assert.deepEqual(await response.json(),{ok:true})
  }
  assert.deepEqual(values,[true,false])
})
