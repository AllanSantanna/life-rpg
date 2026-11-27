import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Verificação leve das Novidades da versão, usada só na preparação de uma
 * publicação (localmente e no deploy da main em pages.yml); não roda durante o
 * desenvolvimento nem altera o catálogo. Compara a última versão publicada com
 * o HEAD e, quando há mudança no código entregue ao usuário, exige uma decisão
 * explícita: atualizar o catálogo ou declarar que não há novidade relevante.
 * Commits só de testes, documentação, scripts ou CI passam sem exigência.
 * Não avalia a qualidade dos textos: isso é revisão humana e
 * `releases.test.tsx`. Guia: docs/product/release-notes.md.
 */
export const CATALOG_FILE = 'apps/web/src/app/whats-new/releases.ts';
export const DECISION_FILE = 'docs/product/release-notes-decision.json';
export const DECISIONS = [
  'no-user-facing-changes',
  'covered-by-existing-release',
];
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Arquivo que chega ao aplicativo publicado (exclui testes e documentação). */
export function isUserFacing(file) {
  const app =
    file.startsWith('apps/web/src/') ||
    file.startsWith('apps/web/public/') ||
    file === 'apps/web/index.html';
  return (
    app &&
    !/\.test\.[cm]?[jt]sx?$/.test(file) &&
    !file.startsWith('apps/web/src/test/') &&
    !file.endsWith('.md')
  );
}

/** Identificadores das entradas do catálogo (`id: 'AAAA-MM-DD'` de cada release). */
export function catalogIds(source) {
  return [...source.matchAll(/^ {4}id: '(\d{4}-\d{2}-\d{2})',$/gm)].map(
    (match) => match[1],
  );
}

/** Erros de formato da declaração; lista vazia quando válida. */
export function validateDecision(raw, ids) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return [`${DECISION_FILE} não é um JSON válido.`];
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data))
    return [`${DECISION_FILE} deve conter um objeto.`];
  const errors = [];
  const allowed = ['decision', 'release', 'reviewedAt', 'reason'];
  for (const key of Object.keys(data))
    if (!allowed.includes(key))
      errors.push(`${DECISION_FILE}: campo desconhecido "${key}".`);
  if (!DECISIONS.includes(data.decision))
    errors.push(
      `${DECISION_FILE}: "decision" deve ser ${DECISIONS.map((d) => `"${d}"`).join(' ou ')}.`,
    );
  if (typeof data.reviewedAt !== 'string' || !DATE.test(data.reviewedAt))
    errors.push(`${DECISION_FILE}: "reviewedAt" deve ser uma data AAAA-MM-DD.`);
  if (typeof data.reason !== 'string' || data.reason.trim().length < 20)
    errors.push(
      `${DECISION_FILE}: "reason" deve explicar a decisão (20 caracteres ou mais).`,
    );
  if (data.decision === 'covered-by-existing-release') {
    if (!ids.includes(data.release))
      errors.push(
        `${DECISION_FILE}: "release" deve ser uma entrada existente do catálogo (${ids.join(', ') || 'nenhuma'}).`,
      );
  } else if (data.release !== undefined)
    errors.push(
      `${DECISION_FILE}: "release" só se aplica a "covered-by-existing-release".`,
    );
  return errors;
}

/**
 * Decisão pura a partir dos arquivos alterados e do conteúdo atual da
 * declaração (`null` se ausente) e do catálogo.
 */
export function evaluateReleaseNotes({ changed, decisionRaw, catalogSource }) {
  const errors =
    decisionRaw === null
      ? []
      : validateDecision(decisionRaw, catalogIds(catalogSource));
  if (errors.length) return { ok: false, errors };
  const app = changed.filter(isUserFacing);
  if (!app.length)
    return {
      ok: true,
      message:
        'Novidades da versão: sem mudanças no aplicativo; nenhuma entrada exigida.',
    };
  if (changed.includes(CATALOG_FILE))
    return {
      ok: true,
      message:
        'Novidades da versão: catálogo atualizado (conteúdo validado por releases.test.tsx).',
    };
  if (changed.includes(DECISION_FILE) && decisionRaw !== null)
    return {
      ok: true,
      message: `Novidades da versão: decisão declarada em ${DECISION_FILE}.`,
    };
  const sample = app.slice(0, 10).map((file) => `  - ${file}`);
  if (app.length > sample.length)
    sample.push(`  - … e mais ${app.length - sample.length}`);
  return {
    ok: false,
    errors: [
      'Novidades da versão: há mudanças no aplicativo sem decisão sobre o catálogo.',
      ...sample,
      `Atualize ${CATALOG_FILE} ou registre a decisão em ${DECISION_FILE}.`,
      'Guia: docs/product/release-notes.md',
    ],
  };
}

function git(root, args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const base =
    process.argv[2] || process.env.RELEASE_NOTES_BASE || 'origin/main';
  // Push que cria a branch: não há versão anterior para comparar.
  if (/^0+$/.test(base)) {
    console.log(
      'Novidades da versão: sem base anterior; verificação ignorada.',
    );
    process.exit(0);
  }
  try {
    git(root, ['rev-parse', '--verify', '--quiet', `${base}^{commit}`]);
  } catch {
    const message = `Novidades da versão: base "${base}" indisponível (execute git fetch ou informe a base).`;
    if (process.env.CI) {
      console.error(message);
      process.exit(1);
    }
    console.warn(`${message} Verificação ignorada fora do CI.`);
    process.exit(0);
  }
  const changed = git(root, ['diff', '--name-only', `${base}...HEAD`])
    .split('\n')
    .filter(Boolean);
  const decisionPath = join(root, DECISION_FILE);
  const result = evaluateReleaseNotes({
    changed,
    decisionRaw: existsSync(decisionPath)
      ? readFileSync(decisionPath, 'utf8')
      : null,
    catalogSource: readFileSync(join(root, CATALOG_FILE), 'utf8'),
  });
  if (result.ok) console.log(result.message);
  else {
    for (const line of result.errors) console.error(line);
    process.exitCode = 1;
  }
}
