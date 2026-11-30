import { readSnapshot } from './audit-storage-helpers.mjs';

const combos = [
  ['ambos', true, true],
  ['so-acoes', true, false],
  ['so-voz', false, true],
  ['nenhum', false, false],
];

/**
 * Audita Configurações: acesso (Perfil no celular, rodapé da navegação lateral
 * no computador), as quatro combinações dos botões globais (48 px,
 * centralização, sem espaço reservado) e a preservação dos registros. Termina
 * com as duas preferências ativadas, como no padrão.
 */
export async function auditSettings({ page, base, width, capture, check }) {
  const touch = width < 768;
  const desktop = width >= 1024;
  const press = (locator) => (touch ? locator.tap() : locator.click());
  const before = await readSnapshot(page);

  // Acesso.
  await page.goto(base + '/perfil');
  await page.locator('.app-shell').waitFor();
  const entry = page.locator('.settings-entry');
  const footer = page
    .locator('.sidebar-footer')
    .getByRole('button', { name: 'Configurações' });
  check(
    (await entry.isVisible()) === !desktop &&
      (await footer.isVisible()) === desktop,
    'configuracoes-acesso',
    width,
    desktop
      ? 'No computador o acesso fica no rodapé da navegação lateral.'
      : 'No celular e no tablet o acesso fica no Perfil.',
  );
  if (desktop) await press(footer);
  else {
    await entry.scrollIntoViewIfNeeded();
    await capture(page, 'perfil-acesso-configuracoes', width);
    await press(entry);
  }
  await page.getByRole('region', { name: 'Gerenciamento de dados' }).waitFor();
  await capture(page, 'configuracoes', width);
  if (desktop) {
    const placement = await page.evaluate(() => {
      const sidebar = document
        .querySelector('.sidebar')
        .getBoundingClientRect();
      const item = document
        .querySelector('.sidebar-footer .nav-item')
        .getBoundingClientRect();
      return { gap: sidebar.bottom - item.bottom, height: item.height };
    });
    check(
      placement.gap >= 0 && placement.gap <= 40 && placement.height >= 44,
      'configuracoes-rodape',
      width,
      `Item a ${placement.gap}px da base, ${placement.height}px de altura`,
    );
    check(
      (await footer.getAttribute('aria-current')) === 'page',
      'configuracoes-ativo',
      width,
      'Configurações deve indicar a seção ativa na navegação lateral.',
    );
  } else {
    const profile = page
      .getByRole('navigation', { name: 'Navegação principal' })
      .getByRole('button', { name: 'Perfil' });
    check(
      (await profile.getAttribute('class')).includes('active') &&
        (await page
          .getByRole('navigation', { name: 'Navegação principal' })
          .getByRole('button')
          .count()) === 5,
      'configuracoes-aba-perfil',
      width,
      'A barra inferior mantém cinco abas, com Perfil destacado.',
    );
    await press(page.getByRole('button', { name: 'Voltar ao Perfil' }));
    await page.waitForURL(/\/perfil$/);
    await page.goBack();
    await page
      .getByRole('region', { name: 'Gerenciamento de dados' })
      .waitFor();
  }

  for (const [name, quick, voice] of combos) {
    await page.goto(base + '/configuracoes');
    await page.getByRole('region', { name: 'Interface' }).waitFor();
    for (const [label, wanted] of [
      ['Mostrar Ações Rápidas', quick],
      ['Mostrar Comando por Voz', voice],
    ]) {
      const toggle = page.getByRole('switch', { name: label });
      if ((await toggle.isChecked()) !== wanted) await press(toggle);
      check(
        (await toggle.isChecked()) === wanted,
        `configuracoes-${name}`,
        width,
        `${label} deveria estar ${wanted ? 'ativado' : 'desativado'}`,
      );
    }
    await capture(page, `configuracoes-${name}`, width);
    // Recarregar mantém a escolha; Início mostra o resultado.
    await page.goto(base + '/');
    await page.locator('.app-shell').waitFor();
    const layout = await page.evaluate(() => {
      const group = document.querySelector('.global-actions');
      const boxes = [
        ...document.querySelectorAll(
          '.quick-actions__trigger, .voice-command__trigger',
        ),
      ].map((element) => {
        const r = element.getBoundingClientRect();
        return { width: r.width, height: r.height, center: r.x + r.width / 2 };
      });
      const main = document.getElementById('main');
      const nav = document.querySelector('.sidebar').getBoundingClientRect();
      const groupBox = group?.getBoundingClientRect();
      return {
        group: !!group,
        boxes,
        groupCenter: groupBox ? groupBox.x + groupBox.width / 2 : null,
        groupBottom: groupBox ? groupBox.bottom : null,
        navTop: nav.top,
        viewport: document.documentElement.clientWidth,
        padding: parseFloat(getComputedStyle(main).paddingBottom),
        settings: !!document
          .querySelector('.sidebar-footer .nav-item')
          ?.checkVisibility(),
      };
    });
    const expected = Number(quick) + Number(voice);
    check(
      layout.boxes.length === expected && layout.group === expected > 0,
      `botoes-${name}`,
      width,
      `${layout.boxes.length} botões visíveis, esperado ${expected}`,
    );
    if (!desktop) {
      check(
        layout.boxes.every(
          (box) =>
            Math.abs(box.width - 48) < 0.5 && Math.abs(box.height - 48) < 0.5,
        ),
        `botoes-${name}-48px`,
        width,
        `Tamanhos: ${layout.boxes.map((b) => `${b.width}x${b.height}`).join(', ')}`,
      );
      if (expected > 0)
        check(
          Math.abs(layout.groupCenter - layout.viewport / 2) <= 1 &&
            layout.groupBottom <= layout.navTop,
          `botoes-${name}-centro`,
          width,
          `Centro do grupo ${layout.groupCenter}px; janela ${layout.viewport}px`,
        );
      check(
        expected > 0 ? layout.padding === 176 : layout.padding === 112,
        `botoes-${name}-espaco`,
        width,
        `Espaço inferior reservado: ${layout.padding}px`,
      );
    } else
      check(
        layout.settings,
        `botoes-${name}-configuracoes`,
        width,
        'Configurações deve continuar disponível na navegação lateral.',
      );
    await capture(page, `inicio-botoes-${name}`, width);
  }

  // Volta ao padrão e confirma que nada nos registros mudou.
  await page.goto(base + '/configuracoes');
  for (const label of ['Mostrar Ações Rápidas', 'Mostrar Comando por Voz']) {
    const toggle = page.getByRole('switch', { name: label });
    if (!(await toggle.isChecked())) await press(toggle);
  }
  check(
    (await readSnapshot(page)) === before,
    'configuracoes-dados',
    width,
    'Preferências da interface não podem alterar os registros.',
  );
}
