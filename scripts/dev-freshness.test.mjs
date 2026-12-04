import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { evaluateFreshness, storageVersion } from './check-dev-freshness.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('lê a versão de armazenamento declarada no código atual', () => {
  const source = readFileSync(
    join(root, 'apps/web/src/app/playerState.ts'),
    'utf8',
  );
  assert.equal(typeof storageVersion(source), 'number');
  assert.equal(storageVersion('sem versão'), null);
});

test('libera a branch que contém a origin/main', () => {
  assert.deepEqual(evaluateFreshness({ behind: false, local: 8, remote: 10 }), {
    level: 'ok',
  });
});

test('só avisa quando a branch está atrás com o mesmo formato', () => {
  assert.equal(
    evaluateFreshness({ behind: true, local: 10, remote: 10 }).level,
    'warn',
  );
});

test('bloqueia a branch que não lê os registros da origin/main', () => {
  const result = evaluateFreshness({ behind: true, local: 8, remote: 10 });
  assert.equal(result.level, 'error');
  assert.match(result.lines.join('\n'), /Registros salvos protegidos/);
});

test('permite ignorar o bloqueio de forma explícita', () => {
  assert.equal(
    evaluateFreshness({ behind: true, local: 8, remote: 10, allowStale: true })
      .level,
    'warn',
  );
});
