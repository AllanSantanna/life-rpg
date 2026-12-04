import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Executado antes de `npm run dev`. Os registros do navegador são gravados por
 * origem (ex.: http://127.0.0.1:5173), compartilhada por todas as branches.
 * Se uma branch mais nova gravou os dados em um formato de armazenamento
 * maior, uma branch mais antiga não consegue lê-los e o app mostra o aviso
 * "Registros salvos protegidos". Este script impede iniciar o servidor nesse
 * caso e indica como atualizar a branch. Nunca altera o Git nem os dados.
 * Para ignorar conscientemente: LIFE_RPG_ALLOW_STALE=1 npm run dev.
 */
const STATE_FILE = 'apps/web/src/app/playerState.ts';
const VERSION = /PLAYER_STORAGE_VERSION = (\d+);/;

/** Versão de armazenamento declarada no código; `null` se não encontrada. */
export function storageVersion(source) {
  const match = VERSION.exec(source ?? '');
  return match ? Number(match[1]) : null;
}

/**
 * Decisão pura. `behind`: a branch não contém `origin/main`.
 * Bloqueia só quando a `origin/main` grava um formato que a branch não lê.
 */
export function evaluateFreshness({ behind, local, remote, allowStale }) {
  if (!behind) return { level: 'ok' };
  const incompatible = local !== null && remote !== null && remote > local;
  const update =
    'Atualize antes de rodar: na main, "git pull --ff-only"; em uma branch de tarefa, integre a main atualizada (com autorização).';
  if (!incompatible)
    return {
      level: 'warn',
      lines: [
        'Aviso: esta branch não contém a versão mais recente da origin/main.',
        update,
      ],
    };
  const lines = [
    `Esta branch grava registros na versão ${local}, mas a origin/main já usa a versão ${remote}.`,
    'Se o navegador já tiver registros da versão mais nova, o app mostrará "Registros salvos protegidos" e não salvará nada.',
    update,
    'Para iniciar mesmo assim: LIFE_RPG_ALLOW_STALE=1 npm run dev',
  ];
  return { level: allowStale ? 'warn' : 'error', lines };
}

function git(root, args, timeout = 15000) {
  return execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    timeout,
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  try {
    git(root, ['fetch', '--quiet', 'origin', 'main'], 8000);
  } catch {
    console.warn(
      'Verificação da branch: sem acesso ao remoto; usando a última origin/main conhecida.',
    );
  }
  let behind = false;
  try {
    git(root, ['rev-parse', '--verify', '--quiet', 'origin/main^{commit}']);
    try {
      git(root, ['merge-base', '--is-ancestor', 'origin/main', 'HEAD']);
    } catch {
      behind = true;
    }
  } catch {
    process.exit(0); // Sem origin/main (ex.: cópia sem remoto): nada a comparar.
  }
  let remote = null;
  try {
    remote = storageVersion(git(root, ['show', `origin/main:${STATE_FILE}`]));
  } catch {
    remote = null;
  }
  let local = null;
  try {
    local = storageVersion(git(root, ['show', `HEAD:${STATE_FILE}`]));
  } catch {
    local = null;
  }
  const result = evaluateFreshness({
    behind,
    local,
    remote,
    allowStale: process.env.LIFE_RPG_ALLOW_STALE === '1',
  });
  if (result.level === 'error') {
    for (const line of result.lines) console.error(line);
    process.exitCode = 1;
  } else if (result.level === 'warn')
    for (const line of result.lines) console.warn(line);
}
