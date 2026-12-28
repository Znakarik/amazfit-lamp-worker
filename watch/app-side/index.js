import { BaseSideService } from '@zeppos/zml/base-side'
import { defaultOrigin } from '../shared/origin'
import { sendPower } from './power'

AppSideService(BaseSideService({
  onInit() { console.log('Lamp 1.0.3: phone ready') },
  onSettingsChange(event) {
    if (!event || event.key !== 'probe') return
    const storage = settings.settingsStorage
    const probe = storage.getItem('probe')
    if (probe && storage.getItem('probeReply') !== probe) storage.setItem('probeReply', probe)
  },
  async onRequest(req, reply) {
    if (req.method === 'PING') {
      console.log('Lamp 1.0.3: ping received')
      const storage = settings.settingsStorage
      storage.setItem('lastPing', String(Date.now()))
      reply(null, {ready: Boolean(storage.getItem('token'))})
      return
    }
    const result = await sendPower(req, key => settings.settingsStorage.getItem(key) || (key === 'origin' ? defaultOrigin : ''), options => fetch(options))
    reply(null, result)
  }
}))
