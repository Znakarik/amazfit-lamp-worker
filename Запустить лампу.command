#!/bin/bash
set -eu
cd "$(dirname "$0")"
umask 077
if ! command -v cloudflared >/dev/null; then brew install cloudflared; fi
if [[ ! -f .env ]]; then
  printf 'Введите три значения из Tuya. Ввод скрыт.\n'
  for key in TUYA_CLIENT_ID TUYA_CLIENT_SECRET TUYA_DEVICE_ID; do
    read -r -s -p "$key: " value
    echo
    [[ "$value" =~ ^[a-zA-Z0-9_-]+$ ]] || { echo "Проверьте значение $key"; exit 1; }
    printf -v "$key" '%s' "$value"
  done
  tmp=$(mktemp .env.XXXXXX)
  trap 'rm -f "$tmp"' EXIT
  printf 'TUYA_CLIENT_ID=%s\nTUYA_CLIENT_SECRET=%s\nTUYA_DEVICE_ID=%s\nLAMP_TOKEN=%s\n' "$TUYA_CLIENT_ID" "$TUYA_CLIENT_SECRET" "$TUYA_DEVICE_ID" "$(openssl rand -hex 24)" > "$tmp"
  mv "$tmp" .env
fi
node --env-file=.env backend/server.mjs &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
sleep 1
kill -0 "$server" || exit 1
echo 'Скопируйте ключ управления в настройки Лампы в Zepp:'
node --env-file=.env -p 'process.env.LAMP_TOKEN'
echo 'В поле адреса введите HTTPS-адрес trycloudflare.com из окна ниже. Оставьте окно открытым.'
cloudflared tunnel --url http://127.0.0.1:8787
