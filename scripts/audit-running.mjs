import { readSnapshot } from './audit-storage-helpers.mjs';

/** CSV sintético: duas corridas de rua, uma na esteira e um treino. */
const stravaCsv = [
  'ID da atividade,Data da atividade,Nome da atividade,Tipo de atividade,Tempo decorrido,Distância,Tempo decorrido,Tempo de movimentação,Distância,Elevação mínima,Elevação máxima',
  '901,"2 de nov. de 2026, 07:00:00",Rua,Corrida,1900,"5,00",1900,1800.0,5000.0,10.0,20.0',
  '902,"9 de nov. de 2026, 07:00:00",Rua,Corrida,3700,"10,00",3700,3600.0,10000.0,8.0,30.0',
  '903,"9 de nov. de 2026, 08:00:00",Academia,Treino,3600,"0,00",3600,3600.0,0.0,,',
  '904,"10 de nov. de 2026, 07:00:00",Esteira,Corrida,1200,"3,00",1200,1200.0,3000.0,0.0,0.0',
].join('\n');

/**
 * Audita a Corrida em Treinos com o fixture preenchido (seis corridas até
 * 16/11/2026, a mesma data da última sessão de musculação, para que a aba
 * inicial continue sendo Musculação). Percorre Evolução, Recordes, os dois
 * modos do Mapa cardiorrespiratório, Histórico, a janela de registro e a de
 * Importar do Strava (com o passo a passo no “?” e a prévia de um CSV
 * sintético, cancelada antes de importar), sem alterar dados persistidos.
 */
export async function auditRunning({ page, base, width, capture, check }) {
  const touch = width < 768;
  const press = (locator) => (touch ? locator.tap() : locator.click());
  await page.goto(base + '/treinos');
  await page.locator('main').waitFor();
  const modality = page.getByRole('tablist', {
    name: 'Modalidade de treino',
    exact: true,
  });
  check(
    (await modality
      .getByRole('tab', { name: 'Musculação', exact: true })
      .getAttribute('aria-selected')) === 'true',
    'corrida-aba-inicial',
    width,
    'Com musculação e corrida no mesmo dia, Treinos deve abrir em Musculação.',
  );
  const original = await readSnapshot(page);
  await press(modality.getByRole('tab', { name: /^Corrida/ }));
  const section = page.getByRole('region', { name: 'Corrida', exact: true });
  await section.waitFor();
  await capture(page, 'corrida-evolucao', width);
  const tabs = section.getByRole('tablist', {
    name: 'Acompanhamento da corrida',
    exact: true,
  });

  await press(tabs.getByRole('tab', { name: 'Recordes', exact: true }));
  await section.locator('.record-card').first().waitFor();
  await capture(page, 'corrida-recordes', width);
  // Fixture: meia maratona feita (21,1 km) e maratona ainda bloqueada.
  const locked = await section.locator('.record-card[data-locked]').count();
  check(
    locked === 1,
    'corrida-recordes-bloqueados',
    width,
    `Marcas bloqueadas: ${locked} (esperada só a maratona).`,
  );
  const badges = await section.locator('.record-card__badge').count();
  check(
    badges > 0,
    'corrida-recordes-recentes',
    width,
    'Recordes dos últimos 14 dias devem exibir o selo “Recente”.',
  );

  await press(
    tabs.getByRole('tab', { name: 'Mapa cardiorrespiratório', exact: true }),
  );
  const map = page.getByRole('region', {
    name: 'Mapa cardiorrespiratório',
    exact: true,
  });
  await map.waitFor();
  await map.locator('.cardio-map__base').evaluate((image) => image.decode());
  await capture(page, 'corrida-mapa-condicionamento', width);
  await press(
    map.getByRole('tab', { name: 'Recuperação aeróbica', exact: true }),
  );
  await capture(page, 'corrida-mapa-recuperacao', width);

  await press(tabs.getByRole('tab', { name: /^Histórico/ }));
  await capture(page, 'corrida-historico', width);

  await press(
    section.getByRole('button', { name: 'Registrar corrida', exact: true }),
  );
  const form = page.getByRole('form', { name: 'Registrar corrida' });
  await form.waitFor();
  await capture(page, 'corrida-formulario', width);
  await press(form.getByRole('button', { name: 'Cancelar', exact: true }));
  await form.waitFor({ state: 'detached' });

  // Barra: “Registrar corrida” (principal) nunca abaixo do secundário.
  const [registerBox, importBox] = await Promise.all(
    ['Registrar corrida', 'Importar do Strava'].map((name) =>
      section.getByRole('button', { name, exact: true }).boundingBox(),
    ),
  );
  check(
    !!registerBox && !!importBox && registerBox.y <= importBox.y,
    'corrida-barra',
    width,
    `Registrar corrida em y=${registerBox?.y}, Importar do Strava em y=${importBox?.y}.`,
  );
  await press(
    section.getByRole('button', { name: 'Importar do Strava', exact: true }),
  );
  const strava = page.getByRole('dialog', { name: 'Importar do Strava' });
  await strava.waitFor();
  await capture(page, 'corrida-strava', width);
  await press(
    strava.getByRole('button', {
      name: 'Passo a passo para exportar do Strava',
      exact: true,
    }),
  );
  const help = page.getByRole('dialog', { name: 'Como exportar do Strava' });
  await help.waitFor();
  await page.waitForTimeout(250);
  await capture(page, 'corrida-strava-ajuda', width);
  const viewport = page.viewportSize();
  const box = await help.boundingBox();
  check(
    !!box &&
      box.x >= 0 &&
      box.y >= 0 &&
      box.x + box.width <= viewport.width + 0.5 &&
      box.y + box.height <= viewport.height + 0.5,
    'corrida-strava-ajuda',
    width,
    `Ajuda do Strava fora da tela: ${JSON.stringify(box)}`,
  );
  await press(help.getByRole('button', { name: 'Fechar ajuda', exact: true }));
  // Prévia com um CSV sintético (estrutura do cabeçalho em português); a
  // auditoria cancela antes de importar, então nada é gravado.
  await strava.locator('input[type="file"]').setInputFiles({
    name: 'activities.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(stravaCsv, 'utf8'),
  });
  const preview = strava.getByRole('group', { name: 'Prévia da importação' });
  await preview.waitFor();
  await capture(page, 'corrida-strava-previa', width);
  const overflow = await strava.evaluate(
    (dialog) => dialog.scrollWidth - dialog.clientWidth,
  );
  check(
    overflow <= 1,
    'corrida-strava-previa',
    width,
    `A prévia do Strava transborda ${overflow}px na horizontal.`,
  );
  await press(strava.getByRole('button', { name: 'Cancelar', exact: true }));
  await strava.waitFor({ state: 'detached' });

  check(
    (await readSnapshot(page)) === original,
    'corrida-somente-leitura',
    width,
    'Consultar a Corrida e cancelar o registro não podem alterar dados.',
  );
}
