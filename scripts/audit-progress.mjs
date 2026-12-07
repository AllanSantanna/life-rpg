/**
 * Audita Meu Progresso (Treinos avançados) já aberto: duas seções, Antes ×
 * Agora com a diferença real do fixture, volume em destaque e a ajuda
 * contextual aberta dentro da tela, sem alterar dados.
 */
export async function auditProgress({ page, width, capture, check }) {
  const touch = width < 768;
  const press = (locator) => (touch ? locator.tap() : locator.click());
  const viewport = page.viewportSize();
  const sections = await page
    .locator('.progress-overview > .progress-section')
    .evaluateAll((elements) =>
      elements.map((element) => {
        const label = element.getAttribute('aria-labelledby');
        return (
          document.getElementById(label)?.getAttribute('aria-label') ??
          document.getElementById(label)?.textContent
        );
      }),
    );
  check(
    sections.join('|') === 'Evolução|Volume de treino',
    'progresso-secoes',
    width,
    `Seções: ${sections.join(', ')}`,
  );
  const evolution = page.getByRole('region', { name: 'Evolução' });
  // Fixture: 65 kg × 8 e depois 70 kg × 8 no supino.
  check(
    (await evolution.locator('.progress-delta strong').textContent()) ===
      '+5 kg',
    'progresso-diferenca',
    width,
    'A diferença deve refletir os registros (+5 kg com as mesmas repetições).',
  );
  const primary = page.locator('.progress-metric[data-primary="true"] strong');
  const secondary = page.locator('.progress-metric:not([data-primary]) strong');
  const sizes = await Promise.all(
    [primary, secondary].map((l) =>
      l.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
    ),
  );
  check(
    sizes[0] > sizes[1],
    'progresso-volume-destaque',
    width,
    `Séries válidas (${sizes[0]}px) devem ter mais destaque que a carga (${sizes[1]}px).`,
  );
  const trigger = page.getByRole('button', {
    name: 'Ajuda sobre volume de treino',
    exact: true,
  });
  await trigger.scrollIntoViewIfNeeded();
  await press(trigger);
  const dialog = page.getByRole('dialog', { name: 'Volume de treino' });
  await dialog.waitFor();
  await page.waitForTimeout(250);
  const box = await dialog.boundingBox();
  check(
    !!box &&
      box.x >= 0 &&
      box.y >= 0 &&
      box.x + box.width <= viewport.width + 0.5 &&
      box.y + box.height <= viewport.height + 0.5,
    'progresso-ajuda',
    width,
    'A ajuda contextual deve abrir inteira dentro da tela.',
  );
  await capture(page, 'treinos-progresso-ajuda', width);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  check(
    await trigger.evaluate((el) => el === document.activeElement),
    'progresso-ajuda-foco',
    width,
    'Fechar a ajuda deve devolver o foco ao “?”.',
  );
}

/**
 * Audita a aba Recordes da Musculação já aberta: três destaques, cartões por
 * exercício e as seis abas em duas linhas de três até 600 px (uma linha
 * acima), com os rótulos inteiros.
 */
export async function auditStrengthRecords({ page, width, check }) {
  const records = page.getByRole('region', { name: 'Recordes', exact: true });
  await records.locator('.record-card').first().waitFor();
  const highlights = await records
    .getByRole('list', { name: 'Destaques', exact: true })
    .getByRole('listitem')
    .count();
  check(
    highlights === 3 &&
      (await records.getByRole('heading', { level: 5 }).count()) > 0,
    'recordes-cartoes',
    width,
    `Recordes: ${highlights} destaques e cartões por exercício esperados.`,
  );
  const tabs = await page
    .getByRole('tablist', { name: 'Musculação', exact: true })
    .getByRole('tab')
    .evaluateAll((elements) =>
      elements.map((element) => ({
        top: Math.round(element.getBoundingClientRect().top),
        clipped: [...element.querySelectorAll('span')].some(
          (span) => span.scrollWidth > span.clientWidth + 1,
        ),
      })),
    );
  const rows = new Set(tabs.map((tab) => tab.top)).size;
  check(
    tabs.length === 6 &&
      rows === (width <= 600 ? 2 : 1) &&
      tabs.every((tab) => !tab.clipped),
    'recordes-abas',
    width,
    `Abas da Musculação: ${tabs.length} em ${rows} linha(s); rótulo cortado: ${tabs.some((tab) => tab.clipped)}.`,
  );
}
