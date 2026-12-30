#!/usr/bin/env bash
# Pruebas de la retención y de los avisos de conexión de backup-prod.sh (sin red ni VPS).
# Uso (en WSL): bash infra/backup/backup-prod.test.sh

set -Eeuo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=backup-prod.sh
source "$here/backup-prod.sh"
log() { :; }

failures=0
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

check() {
  local description=$1 expected=$2 actual=$3
  if [[ $expected == "$actual" ]]; then
    echo "ok   - $description"
  else
    echo "FAIL - $description"
    echo "       esperado: $expected"
    echo "       obtenido: $actual"
    failures=$((failures + 1))
  fi
}

listing() {
  (cd "$1" && ls -1 | sort | tr '\n' ' ' | sed 's/ $//')
}

# file_date
check "file_date lee la fecha del nombre" "2026-11-17" \
  "$(file_date /x/hallazgos_db_prod-2026-11-17_1400.dump)"
check "file_date ignora nombres sin fecha" "" "$(file_date /x/notas.txt)"

# prune_daily: con hoy = 2026-11-17 y 30 días, el corte es 2026-10-18.
daily="$tmp/daily"
mkdir -p "$daily"
touch "$daily/hallazgos_db_prod-2026-10-17_1400.dump" \
  "$daily/globals-2026-10-17_1400.sql" \
  "$daily/hallazgos_db_prod-2026-10-18_0900.dump" \
  "$daily/hallazgos_db_prod-2026-11-17_1400.dump" \
  "$daily/hallazgos_db_prod-2026-11-17_1400.dump.part" \
  "$daily/LEEME.txt"
prune_daily "$daily" 2026-11-17 30
check "prune_daily borra solo lo anterior al corte y respeta otros archivos" \
  "LEEME.txt hallazgos_db_prod-2026-10-18_0900.dump hallazgos_db_prod-2026-11-17_1400.dump hallazgos_db_prod-2026-11-17_1400.dump.part" \
  "$(listing "$daily")"

# wait_for_vps: registra el error real de ssh.
CONNECT_ATTEMPTS=3
CONNECT_RETRY_SECONDS=0
calls="$tmp/calls"
log() { printf '%s\n' "$*" >> "$tmp/log"; }

remote() {
  echo x >> "$calls"
  printf '** WARNING: aviso previo\r\nPermission denied (publickey,password).\r\n' >&2
  return 255
}
result=0
wait_for_vps || result=$?
check "wait_for_vps falla si ssh nunca conecta" "1" "$result"
check "wait_for_vps agota los intentos" "3" "$(grep -c x "$calls")"
check "wait_for_vps registra el error real de ssh" \
  "No se pudo conectar al VPS: Permission denied (publickey,password). (intento 3/3)" \
  "$(tail -n 1 "$tmp/log")"
check "wait_for_vps deja la causa para el aviso" \
  "No se pudo conectar al VPS: Permission denied (publickey,password)." "$FAIL_REASON"

remote() { return 255; }
wait_for_vps || true
check "wait_for_vps avisa si ssh no dio mensaje" \
  "No se pudo conectar al VPS: ssh falló sin mensaje" "$FAIL_REASON"

: > "$calls"
remote() {
  echo x >> "$calls"
  (($(grep -c x "$calls") >= 2))
}
result=0
wait_for_vps || result=$?
check "wait_for_vps se recupera en un reintento" "0 2" "$result $(grep -c x "$calls")"
check "wait_for_vps limpia la causa al conectar" "" "$FAIL_REASON"

if ((failures > 0)); then
  echo "$failures prueba(s) fallaron"
  exit 1
fi
echo "Todas las pruebas pasaron"
