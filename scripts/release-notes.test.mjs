import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  CATALOG_FILE,
  DECISION_FILE,
  catalogIds,
  evaluateReleaseNotes,
  isUserFacing,
} from './check-release-notes.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const catalogSource = readFileSync(join(root, CATALOG_FILE), 'utf8');
const decision = (data) => JSON.stringify(data);
const valid = {
  decision: 'no-user-facing-changes',
  reviewedAt: '2026-11-27',
  reason: 'Só ajustes internos de desempenho, sem mudança percebida.',
};
const app = 'apps/web/src/app/App.tsx';

test('lê as entradas reais do catálogo', () => {
  const ids = catalogIds(catalogSource);
  assert.ok(ids.includes('2026-11-26'));
  assert.deepEqual([...ids].sort(), ids);
});

test('classifica o que chega ao usuário', () => {
  for (const file of [
    app,
    'apps/web/src/shared/styles/index.css',
    'apps/web/public/manifest.webmanifest',
    'apps/web/index.html',
  ])
    assert.equal(isUserFacing(file), true, file);
  for (const file of [
    'apps/web/src/app/App.test.tsx',
    'apps/web/src/app/settings/interfaceSettings.test.ts',
    'apps/web/src/test/setup.ts',
    'apps/web/src/modules/finances/README.md',
    'docs/ai/git-workflow.md',
    'scripts/audit-visual.mjs',
    '.github/workflows/quality.yml',
    'AGENTS.md',
  ])
    assert.equal(isUserFacing(file), false, file);
});

test('mudanças só técnicas não exigem novidades', () => {
  const result = evaluateReleaseNotes({
    changed: ['docs/README.md', 'apps/web/src/app/App.test.tsx'],
    decisionRaw: null,
    catalogSource,
  });
  assert.equal(result.ok, true);
});

test('mudança no aplicativo sem decisão falha com orientação', () => {
  const result = evaluateReleaseNotes({
    changed: [app],
    decisionRaw: null,
    catalogSource,
  });
  assert.equal(result.ok, false);
  assert.match(result.errors.join('\n'), /release-notes\.md/);
  assert.match(result.errors.join('\n'), /App\.tsx/);
});

test('catálogo atualizado satisfaz a verificação', () => {
  assert.equal(
    evaluateReleaseNotes({
      changed: [app, CATALOG_FILE],
      decisionRaw: null,
      catalogSource,
    }).ok,
    true,
  );
});

test('declaração explícita e alterada nesta mudança satisfaz a verificação', () => {
  assert.equal(
    evaluateReleaseNotes({
      changed: [app, DECISION_FILE],
      decisionRaw: decision(valid),
      catalogSource,
    }).ok,
    true,
  );
  assert.equal(
    evaluateReleaseNotes({
      changed: [app, DECISION_FILE],
      decisionRaw: decision({
        decision: 'covered-by-existing-release',
        release: '2026-11-26',
        reviewedAt: '2026-11-27',
        reason: 'Correção de algo ainda não publicado nessa entrada.',
      }),
      catalogSource,
    }).ok,
    true,
  );
});

test('declaração antiga, sem alteração nesta mudança, não vale de novo', () => {
  assert.equal(
    evaluateReleaseNotes({
      changed: [app],
      decisionRaw: decision(valid),
      catalogSource,
    }).ok,
    false,
  );
});

test('declaração inválida é recusada', () => {
  for (const data of [
    { ...valid, decision: 'talvez' },
    { ...valid, reason: 'curto' },
    { ...valid, reviewedAt: '27/11/2026' },
    { ...valid, extra: true },
    { ...valid, release: '2026-11-26' },
    {
      ...valid,
      decision: 'covered-by-existing-release',
      release: '1999-01-01',
    },
  ])
    assert.equal(
      evaluateReleaseNotes({
        changed: [app, DECISION_FILE],
        decisionRaw: decision(data),
        catalogSource,
      }).ok,
      false,
      JSON.stringify(data),
    );
  assert.equal(
    evaluateReleaseNotes({
      changed: [DECISION_FILE],
      decisionRaw: '{ruim',
      catalogSource,
    }).ok,
    false,
  );
});
