#!/usr/bin/env bash
# Pruebas de punta a punta de la captura nativa (GUIA-APP §14, pruebas 1-9) contra el mock.
# Requisitos: emulador arrancado, APK instalado, vinculado con el código 000000, permiso de SMS
# y acceso a notificaciones encendidos. Si no hay un mock en :4100, el script levanta uno con
# MOCK_EXTRA_PACKAGES=com.android.shell (necesario para que las notificaciones de `adb shell`
# pasen el filtro de paquete en un build de release).
set -uo pipefail

# Un remitente de SMS de la tabla Bank. No va escrito aquí: el catálogo es privado.
SMS_SENDER=${SMS_SENDER:?Ponlo antes de correr: SMS_SENDER=numero ./scripts/e2e-android.sh}

MOCK_PORT="${MOCK_PORT:-4100}"
MOCK="http://localhost:${MOCK_PORT}"
APP_ID="co.sientro.app"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RUN_ID="$(date +%s)$RANDOM"
MOCK_PID=""
PASSED=0
FAILED=0
FAILURES=()

command -v adb >/dev/null || { echo "adb no está en el PATH"; exit 2; }
adb get-state >/dev/null 2>&1 || { echo "No hay emulador conectado"; exit 2; }

cleanup() {
  adb shell svc wifi enable >/dev/null 2>&1
  adb shell svc data enable >/dev/null 2>&1
  [ -n "$MOCK_PID" ] && kill "$MOCK_PID" 2>/dev/null
}
trap cleanup EXIT

if ! curl -s -o /dev/null "$MOCK/__mode"; then
  MOCK_EXTRA_PACKAGES=com.android.shell node "$SCRIPT_DIR/mock-api.mjs" >/dev/null 2>&1 &
  MOCK_PID=$!
  for _ in $(seq 1 20); do curl -s -o /dev/null "$MOCK/__mode" && break; sleep 0.25; done
fi
curl -s -X POST "$MOCK/__reset" >/dev/null

adb shell pm path "$APP_ID" >/dev/null 2>&1 || { echo "La app $APP_ID no está instalada"; exit 2; }
adb shell settings get secure enabled_notification_listeners | grep -q "$APP_ID/" \
  || { echo "Falta el acceso a notificaciones de la app"; exit 2; }
adb shell dumpsys package "$APP_ID" | grep -q "RECEIVE_SMS: granted=true" \
  || { echo "Falta el permiso RECEIVE_SMS"; exit 2; }

clear_received() { curl -s -X DELETE "$MOCK/__received" >/dev/null; }
received() { curl -s "$MOCK/__received"; }
count() { received | python3 -c 'import json,sys; print(json.load(sys.stdin)["count"])'; }

wait_for_count() {
  local expected=$1 timeout=$2 elapsed=0
  while [ "$elapsed" -lt "$timeout" ]; do
    [ "$(count)" -ge "$expected" ] && return 0
    sleep 1
    elapsed=$((elapsed + 1))
  done
  return 1
}

sms() { adb emu sms send "$1" "$2" >/dev/null; }
notify() { adb shell "cmd notification post -S bigtext -t '$1' '$2' '$3'" >/dev/null; }

check() {
  local name=$1 script=$2
  local output
  if output=$(received | python3 -c "$script" 2>&1); then
    PASSED=$((PASSED + 1))
    echo "PASA  $name — $output"
  else
    FAILED=$((FAILED + 1))
    FAILURES+=("$name")
    echo "FALLA $name — $output"
  fi
}

echo "== SíEntró e2e Android (run $RUN_ID) =="

clear_received
T1="Bancolombia: Recibiste una transferencia por \$45.000 de JUAN PEREZ en tu cuenta *1234."
sms $SMS_SENDER "$T1"
wait_for_count 1 15; sleep 3
check "1 SMS de banco ($SMS_SENDER)" "
import json,sys
d=json.load(sys.stdin); items=d['items']
assert d['count']==1, f'esperaba 1 POST, llegaron {d[\"count\"]}'
b=items[0]['body']
assert items[0]['status']==200, items[0]['status']
assert b['source']=='sms' and b['sender']=='$SMS_SENDER', b
assert b['text']=='''$T1''', b['text']
assert b.get('receivedAt'), 'sin receivedAt'
print('1 POST sms $SMS_SENDER, texto entero, receivedAt', b['receivedAt'])
"

clear_received
T2="Bancolombia le informa: Recibiste una transferencia por \$1.250.000 de MARIA FERNANDA GOMEZ RESTREPO en tu cuenta de ahorros terminada en *1234 el 19/12/2026 a las 15:41. Si no reconoces esta transaccion llama a la linea 018000912345. Ref $RUN_ID"
sms $SMS_SENDER "$T2"
wait_for_count 1 15; sleep 3
check "2 SMS largo (${#T2} caracteres)" "
import json,sys
d=json.load(sys.stdin)
assert d['count']==1, f'esperaba 1 POST, llegaron {d[\"count\"]}'
t=d['items'][0]['body']['text']
assert t=='''$T2''', f'texto distinto ({len(t)} caracteres)'
print(f'1 POST con {len(t)} caracteres')
"

clear_received
sms 3001234567 "hola, ¿vienes?"
sleep 8
check "3 SMS personal" "
import json,sys
d=json.load(sys.stdin)
assert d['count']==0, f'salieron {d[\"count\"]} POST'
print('0 POST')
"

clear_received
sms 3105550000 "Nequi: recibiste \$10.000"
wait_for_count 1 15; sleep 3
check "4 remitente desconocido con palabra de banco" "
import json,sys
d=json.load(sys.stdin)
assert d['count']==1, f'esperaba 1 POST, llegaron {d[\"count\"]}'
b=d['items'][0]['body']
assert b['source']=='sms' and b['sender']=='3105550000' and b['text']=='Nequi: recibiste \$10.000', b
print('1 POST sms', b['sender'], repr(b['text']))
"

clear_received
A5="2.${RUN_ID: -3}"
notify Nequi "e2e5$RUN_ID" "Recibiste \$$A5 de JUAN PEREZ"
wait_for_count 1 15; sleep 2
check "5 notificación de Nequi con monto" "
import json,sys
d=json.load(sys.stdin)
assert d['count']==1, f'esperaba 1 POST, llegaron {d[\"count\"]}'
b=d['items'][0]['body']
assert b['source']=='push' and b['sender']=='Nequi', b
assert b['text']=='Nequi: Recibiste \$$A5 de JUAN PEREZ', b['text']
assert b.get('app'), 'sin app'
print('1 POST push', repr(b['text']), 'app=' + b['app'])
"

clear_received
A6="3.${RUN_ID: -3}"
notify Nequi "e2e6$RUN_ID" "Recibiste \$$A6 de ANA"
sleep 2
notify Nequi "e2e6$RUN_ID" "Recibiste \$$A6 de ANA"
sleep 2
notify Nequi "e2e6$RUN_ID" "Recibiste \$$A6 de ANA"
sleep 5
check "6 misma notificación actualizada" "
import json,sys
d=json.load(sys.stdin)
assert d['count']==1, f'esperaba 1 POST, llegaron {d[\"count\"]}'
print('3 publicaciones, 1 POST')
"

clear_received
notify Nequi "e2e7$RUN_ID" "Aprovecha tu crédito preaprobado"
sleep 6
check "7 notificación de Nequi sin cifras" "
import json,sys
d=json.load(sys.stdin)
assert d['count']==0, f'salieron {d[\"count\"]} POST'
print('0 POST')
"

clear_received
notify WhatsApp "e2e8$RUN_ID" "Juan: te pase \$5.000 ya"
sleep 6
check "8 notificación de app que no es banco" "
import json,sys
d=json.load(sys.stdin)
assert d['count']==0, f'salieron {d[\"count\"]} POST'
print('0 POST (título WhatsApp desde com.android.shell; la de Mensajes de la prueba 1 tampoco salió)')
"

clear_received
adb shell svc wifi disable >/dev/null
adb shell svc data disable >/dev/null
sleep 4
T9="Bancolombia: Recibiste \$77.000 de PEDRO en tu cuenta *1234. Ref $RUN_ID"
SENT_AT=$(python3 -c 'import time; print(time.time())')
sms $SMS_SENDER "$T9"
sleep 10
OFFLINE_COUNT=$(count)
adb shell svc wifi enable >/dev/null
adb shell svc data enable >/dev/null
wait_for_count 1 120; sleep 2
check "9 sin red: en cola y reintento con la hora original" "
import json,sys
from datetime import datetime
d=json.load(sys.stdin)
assert $OFFLINE_COUNT==0, 'salió un POST sin red'
ok=[i for i in d['items'] if i['status']==200]
assert len(ok)==1, f'esperaba 1 POST 200, llegaron {len(ok)}'
b=ok[0]['body']
assert b['text']=='''$T9''', b['text']
ts=lambda s: datetime.fromisoformat(s.replace('Z','+00:00')).timestamp()
received_at=ts(b['receivedAt']); arrived=ts(ok[0]['at'])
assert abs(received_at-$SENT_AT)<5, f'receivedAt {b[\"receivedAt\"]} no es la hora del SMS'
assert arrived-received_at>8, 'llegó demasiado pronto para ser un reintento'
print(f'receivedAt {b[\"receivedAt\"]} (hora del SMS), llegó {ok[0][\"at\"]}, {arrived-received_at:.0f} s después')
"

echo "== $PASSED pasan, $FAILED fallan =="
if [ "$FAILED" -gt 0 ]; then
  printf ' - %s\n' "${FAILURES[@]}"
  exit 1
fi
exit 0
