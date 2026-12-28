export async function sendPower(req, read, send) {
  const fail = message => ({ok: false, message})
  if (req?.method !== 'POWER' || typeof req.power !== 'boolean') return fail('Неизвестная команда')
  try {
    const origin = (read('origin') || '').trim().replace(/\/$/, '')
    const token = (read('token') || '').trim()
    if (!/^https:\/\/[a-z\d.-]+(?::\d+)?$/i.test(origin) || !token) return fail('Настройте Лампу в Zepp')
    const result = await send({url: origin + (req.power ? '/lamp/on' : '/lamp/off'),
      method: 'POST', headers: {Authorization: 'Bearer ' + token}})
    const status = result.status ?? result.statusCode
    if (status === 401) return fail('Проверьте ключ Zepp')
    if (status === 502) return fail('Tuya не подтвердила')
    const body = typeof result.body === 'string' ? JSON.parse(result.body) : result.body
    return status === 200 && body?.ok === true ? {ok: true} : fail('Нет подтверждения')
  } catch {
    return fail('Проверьте адрес и сеть')
  }
}
