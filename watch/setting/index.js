import { defaultOrigin } from '../shared/origin'

AppSettingsPage({
  build(props) {
    const storage = props.settingsStorage
    const field = (key, label, initial = '') => TextInput({label,
      value: storage.getItem(key) || initial,
      onChange: value => storage.setItem(key, value.trim())})
    const probe = storage.getItem('probe')
    const reply = storage.getItem('probeReply')
    const lastPing = storage.getItem('lastPing')
    const status = !probe ? 'Проверка ещё не запускалась' :
      reply === probe ? 'Служба iPhone ответила' : 'Ждём ответ службы iPhone…'
    return View({}, [
      Button({label: 'Проверить службу iPhone', onClick: () => storage.setItem('probe', String(Date.now()))}),
      Text({}, [status]),
      Text({}, [lastPing ? 'Последний запрос часов: ' + new Date(Number(lastPing)).toLocaleTimeString() : 'Запросов от часов пока нет']),
      field('origin', 'HTTPS-адрес сервера', defaultOrigin), field('token', 'Ключ управления лампой')
    ])
  }
})
