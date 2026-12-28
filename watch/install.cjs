const http = require('node:http')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const qr = require('qrcode-terminal')
const interfaces = os.networkInterfaces()
const candidates = [interfaces.en0, interfaces.en1, ...Object.values(interfaces)].flat().filter(Boolean)
const address = candidates.find(i => i.family === 'IPv4' && !i.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address))?.address
if (!address) throw Error('Подключите компьютер к домашней Wi-Fi сети')
const bytes = fs.readFileSync(path.join(__dirname, '../install/Lamp.zpk'))
const server = http.createServer((req, res) => {
  if (req.url !== '/lamp.zip' || req.method !== 'GET') {
    res.writeHead(404).end()
    return
  }
  res.writeHead(200, {'Content-Type':'application/zip','Content-Length':bytes.length}).end(bytes)
})
server.listen(0, address, () => {
  const url = 'zpkd1://' + address + ':' + server.address().port + '/lamp.zip'
  console.log('В Zepp откройте режим разработчика и отсканируйте код. После установки закройте окно.')
  qr.generate(url, {small:true})
  console.log(url)
})
