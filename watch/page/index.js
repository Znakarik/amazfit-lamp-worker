import * as ui from '@zos/ui'
import { BasePage } from '@zeppos/zml/base-page'

const transportErrors = {
  1: 'Z1 · Zepp не ответил',
  2: 'Z2 · Нет Bluetooth',
  3: 'Z3 · Служба Zepp спит',
  4: 'Z4 · Ответ не получен'
}

function transportError(error) {
  return transportErrors[error && error.code] || ('Z5 · ' + String(error && error.message || 'Ошибка связи').slice(0, 27))
}

Page(BasePage({
  build() {
    const label = (y, size, text) => ui.createWidget(ui.widget.TEXT, {
      x: 40, y, w: 400, h: 60, text, text_size: size, color: 0xffffff,
      align_h: ui.align.CENTER_H, align_v: ui.align.CENTER_V
    })
    label(64, 42, 'Лампа')
    const status = label(337, 22, 'Соединяемся с Zepp…')
    let busy = true
    this.active = true
    const show = message => {
      if (this.active) status.setProperty(ui.prop.TEXT, message)
    }
    const check = async () => {
      try {
        this.messaging.shakeTimeout = 12000
        const result = await this.request({method: 'PING'}, {timeout: 10000})
        show(result.ready ? 'Zepp на связи' : 'Настройте Лампу в Zepp')
      } catch (error) {
        show(transportError(error))
      } finally {
        busy = false
      }
    }
    check()
    const command = async power => {
      if (busy) return
      busy = true
      status.setProperty(ui.prop.TEXT, 'Отправляем…')
      let message
      try {
        const result = await this.request({method: 'POWER', power}, {timeout: 20000})
        message = result.ok ? 'Команда принята' : result.message
      } catch (error) {
        message = transportError(error)
      } finally {
        busy = false
      }
      if (this.active) status.setProperty(ui.prop.TEXT, message)
    }
    for (const [power, y, text] of [[true, 139, 'Включить'], [false, 238, 'Выключить']]) {
      ui.createWidget(ui.widget.BUTTON, {x: 90, y, w: 300, h: 84, radius: 42, text,
        text_size: 34, color: 0xffffff, normal_color: power ? 0x126340 : 0x394251,
        press_color: 0x53667a, click_func: () => command(power)})
    }
  },
  onDestroy() { this.active = false }
}))
