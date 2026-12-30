/**
 * Último paso del deploy: confirma que los logs siguen llegando a OpenObserve
 * un rato después de arrancar, no solo los del arranque.
 *
 * Origen (30-dic-2026): un error en `OpenObserveLogger.flush()` dejaba de
 * enviar logs tras el primer intervalo sin registros. La API y el worker
 * respondían bien, así que el deploy terminó en verde y las alertas de
 * errores quedaron ciegas 13 horas.
 *
 * Espera los heartbeats periódicos del worker de correos (cada 30 s) emitidos
 * después de iniciar esta revisión. El logger es el mismo en la API.
 *
 * Sale con 1 si OpenObserve responde pero no llegan, o si rechaza la consulta
 * (4xx: la revisión no serviría de nada). Si está caído solo avisa: no es un
 * problema de este release.
 *
 * Consulta con la cuenta de servicio de ~/.o2_token, igual que
 * infra/mail/provision-observe.py: la de OBSERVE_AUTH_HEADER solo puede enviar.
 */
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const { OBSERVE_ENDPOINT, OBSERVE_STREAM = 'api_comportarte' } = process.env;
const TOKEN_FILE =
  process.env.OBSERVE_TOKEN_FILE || join(homedir(), '.o2_token');
const REQUIRED = 2;
const TIMEOUT_MS = Number(process.env.OBSERVE_CHECK_TIMEOUT_MS || 120_000);
const INTERVAL_MS = Number(process.env.OBSERVE_CHECK_INTERVAL_MS || 5_000);

if (!OBSERVE_ENDPOINT) {
  console.log('OpenObserve no está configurado: no se revisan los logs.');
  process.exit(0);
}

const token = readFileSync(TOKEN_FILE, 'utf8').trim();
const authorization = `Basic ${Buffer.from(token).toString('base64')}`;
const startedAt = Date.now();

const countHeartbeats = async () => {
  const response = await fetch(
    `${OBSERVE_ENDPOINT.replace(/\/+$/, '')}/_search?type=logs`,
    {
      method: 'POST',
      headers: {
        Authorization: authorization,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: {
          sql: `SELECT count(*) AS total FROM "${OBSERVE_STREAM}" WHERE context='MailWorker' AND message LIKE '%mail_heartbeat%'`,
          start_time: startedAt * 1000,
          end_time: Date.now() * 1000,
          size: 1,
        },
      }),
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (response.status >= 400 && response.status < 500) {
    console.error(
      `OpenObserve rechazó la consulta (HTTP ${response.status}): revisa ${TOKEN_FILE}.`,
    );
    process.exit(1);
  }
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const { hits } = await response.json();
  return Number(hits?.[0]?.total ?? 0);
};

let total = 0;
let lastError = null;
while (Date.now() - startedAt < TIMEOUT_MS) {
  await sleep(INTERVAL_MS);
  try {
    total = await countHeartbeats();
    lastError = null;
  } catch (error) {
    lastError = error;
    continue;
  }
  if (total >= REQUIRED) {
    const seconds = Math.round((Date.now() - startedAt) / 1000);
    console.log(
      `Logs en OpenObserve OK: ${total} heartbeats nuevos en ${seconds} s`,
    );
    process.exit(0);
  }
}

if (lastError) {
  console.warn(
    `⚠ No se pudo consultar OpenObserve (${lastError.message}): revisa que los logs estén llegando.`,
  );
  process.exit(0);
}

console.error(
  `Solo llegaron ${total} de ${REQUIRED} heartbeats a OpenObserve en ${TIMEOUT_MS / 1000} s: la API o el worker dejaron de enviar logs y las alertas quedan ciegas.`,
);
process.exit(1);
