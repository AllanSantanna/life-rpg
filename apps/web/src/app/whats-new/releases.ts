import type { IconName } from '../../shared/components/Icon';

/**
 * Catálogo das Novidades da versão. Faz parte do build: o aplicativo não
 * consulta o GitHub nem gera changelog no navegador.
 *
 * Para anunciar uma atualização, acrescente uma entrada ao FINAL da lista com
 * um `id` novo no formato `AAAA-MM-DD` (data em que a entrada foi preparada)
 * e a `version` SemVer da publicação, igual à de `package.json`.
 * O identificador cresce com o tempo: a janela abre quando a última entrada é
 * mais recente que a já apresentada. Atualizações sem novidades relevantes não
 * recebem entrada. Detalhes em `README.md` desta pasta.
 */
export interface ReleaseItem {
  /** Identificador único em todo o catálogo (impede anunciar duas vezes). */
  id: string;
  title: string;
  description: string;
  icon: IconName;
}
export interface ReleaseGroup {
  title: string;
  items: readonly ReleaseItem[];
}
export interface Release {
  /**
   * `AAAA-MM-DD`; nunca um hash de commit nem um número técnico. Continua
   * sendo a chave interna que registra as novidades já apresentadas.
   */
  id: string;
  /**
   * Versão SemVer (`MAJOR.MINOR.PATCH`) da publicação, visível ao usuário e
   * igual à `version` do `package.json` na publicação mais recente.
   */
  version: string;
  groups: readonly ReleaseGroup[];
}

export const RELEASE_ID_PATTERN =
  /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** SemVer 2.0.0 sem pré-lançamento nem metadados: `MAJOR.MINOR.PATCH`. */
export const SEMVER_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

/** Compara duas versões SemVer (negativo, zero ou positivo). */
export function compareVersions(a: string, b: string): number {
  const left = a.split('.').map(Number),
    right = b.split('.').map(Number);
  for (let index = 0; index < 3; index++) {
    const diff = (left[index] ?? 0) - (right[index] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export const releases: readonly Release[] = [
  {
    // Primeira atualização após a versão publicada em `main` (c897b4e):
    // carteira única, recorrências e orçamento, ajuda contextual, pizza de
    // distribuição, custo × valor, Ações rápidas e comando por voz.
    id: '2026-11-26',
    version: '1.0.0',
    groups: [
      {
        title: 'Registros',
        items: [
          {
            id: 'quick-actions',
            title: 'Ações rápidas',
            description:
              'Toque em + para registrar treino, sono, leitura ou finanças de qualquer página, com menos cliques.',
            icon: 'plus',
          },
          {
            id: 'voice-commands',
            title: 'Comandos por voz',
            description:
              'Diga, por exemplo, “Dormi sete horas”. Você revisa o registro antes de salvar e também pode digitar a frase.',
            icon: 'mic',
          },
        ],
      },
      {
        title: 'Finanças',
        items: [
          {
            id: 'finances-single-wallet',
            title: 'Finanças reorganizadas',
            description:
              'Carteira única com saldo automático, abas Carteira e Investimentos e explicações nos botões “?”.',
            icon: 'wallet',
          },
          {
            id: 'finances-recurrences-budgets',
            title: 'Recorrências e orçamento',
            description:
              'Programe receitas e despesas periódicas, confirme cada ocorrência e defina limites mensais por categoria.',
            icon: 'calendar',
          },
          {
            id: 'finances-history-tools',
            title: 'Histórico mais prático',
            description:
              'Pesquise movimentações, repita uma receita ou despesa e escolha entre as categorias recentes.',
            icon: 'search',
          },
          {
            id: 'finances-investment-charts',
            title: 'Investimentos mais claros',
            description:
              'Distribuição em pizza, custo × valor em vermelho quando abaixo do custo e resgates informando só o valor.',
            icon: 'chart',
          },
        ],
      },
    ],
  },
  {
    // Após a publicação de 2026-11-26 (4733227): tela de Configurações,
    // Meu Progresso nos treinos, categorias por seletor, despesas essenciais,
    // gráficos do mês e edição no próprio histórico.
    id: '2026-11-30',
    version: '1.1.0',
    groups: [
      {
        title: 'Configurações',
        items: [
          {
            id: 'settings-screen',
            title: 'Configurações',
            description:
              'Nova tela no Perfil, ou no rodapé do menu lateral no computador, com o backup dos seus dados e outras preferências.',
            icon: 'settings',
          },
          {
            id: 'settings-global-buttons',
            title: 'Botões + e de voz opcionais',
            description:
              'Escolha se quer ver o botão de Ações rápidas e o de Comando por voz. A escolha fica salva neste aparelho.',
            icon: 'plus',
          },
        ],
      },
      {
        title: 'Treinos',
        items: [
          {
            id: 'workouts-my-progress',
            title: 'Meu Progresso',
            description:
              'Evolução, recordes e volume dos seus treinos reunidos em uma única aba.',
            icon: 'dumbbell',
          },
        ],
      },
      {
        title: 'Finanças',
        items: [
          {
            id: 'finances-essential-expenses',
            title: 'Despesas essenciais',
            description:
              'Marque cada despesa como essencial ou não essencial e veja a divisão do mês em um gráfico de pizza.',
            icon: 'shield',
          },
          {
            id: 'finances-month-charts',
            title: 'Gráficos do mês',
            description:
              'Compare receitas e despesas do mês e veja cada uma dividida por categoria.',
            icon: 'chart',
          },
          {
            id: 'finances-category-list',
            title: 'Categorias prontas',
            description:
              'Escolha a categoria em uma lista com Transporte, Saúde, Aluguéis e outras, com as mais usadas no topo.',
            icon: 'grid',
          },
          {
            id: 'finances-inline-edit',
            title: 'Edição no histórico',
            description:
              'Edite uma movimentação ali mesmo no histórico e veja a confirmação quando ela for salva.',
            icon: 'edit',
          },
        ],
      },
    ],
  },
  {
    // Publicação após 21e7e56: modulação dos pilares e edição do perfil,
    // Conhecimento ampliado (estudos, audiolivros, livros com capa, edição e
    // capítulos, leituras anteriores, Lendo agora e linha do tempo),
    // privacidade dos valores em Finanças e comandos por voz mais precisos.
    id: '2026-12-02',
    version: '1.2.0',
    groups: [
      {
        title: 'Seu jogo',
        items: [
          {
            id: 'settings-pillar-modules',
            title: 'Escolha seus pilares',
            description:
              'Desative os pilares que não usa. XP, Radar e classe passam a contar só os ativos, sem apagar seus registros.',
            icon: 'settings',
          },
          {
            id: 'profile-edit-page',
            title: 'Editar perfil',
            description:
              'Altere seu nome em uma página própria do Perfil e, se quiser, informe o gênero.',
            icon: 'user',
          },
        ],
      },
      {
        title: 'Conhecimento',
        items: [
          {
            id: 'knowledge-study-audiobooks',
            title: 'Estudos e audiolivros',
            description:
              'Registre sessões de estudo, como idiomas e cursos, e audiolivros pelo ponto em que você parou de ouvir.',
            icon: 'clock',
          },
          {
            id: 'knowledge-library',
            title: 'Biblioteca completa',
            description:
              'Busque livros com capa, acompanhe por páginas ou capítulos, importe leituras antigas e veja tudo em uma linha do tempo.',
            icon: 'book',
          },
        ],
      },
      {
        title: 'Finanças',
        items: [
          {
            id: 'finances-privacy-toggle',
            title: 'Ocultar valores',
            description:
              'Toque no olho em Finanças para esconder os valores, inclusive nos gráficos. Toque de novo para mostrar.',
            icon: 'eye',
          },
        ],
      },
      {
        title: 'Comandos por voz',
        items: [
          {
            id: 'voice-better-understanding',
            title: 'Voz mais precisa',
            description:
              'Entende “dormi 7 horas e meia” e variações, e sugere a categoria certa: cinema em Lazer, macarrão em Mercado.',
            icon: 'mic',
          },
        ],
      },
    ],
  },
  {
    // Publicação após d9672f1 (1.2.1): Corrida em Treinos (registro, atalho,
    // evolução, recordes, histórico e mapa cardiorrespiratório), importação
    // de corridas do Strava, recordes de força em aba própria e gráfico de
    // patrimônio investido na aba Investimentos.
    id: '2026-12-07',
    version: '1.3.0',
    groups: [
      {
        title: 'Treinos',
        items: [
          {
            id: 'workouts-running',
            title: 'Corrida em Treinos',
            description:
              'Registre corridas com distância, tempo e esforço, também pelo atalho de Treino, e acompanhe ritmo, recordes e histórico.',
            icon: 'footprints',
          },
          {
            id: 'workouts-cardio-map',
            title: 'Mapa cardiorrespiratório',
            description:
              'Veja estimativas do seu condicionamento a partir das corridas registradas, em um mapa próprio da Corrida.',
            icon: 'heart',
          },
          {
            id: 'workouts-strava-import',
            title: 'Importar do Strava',
            description:
              'Traga suas corridas de rua pelo arquivo activities.csv do Strava, com prévia antes de confirmar e sem repetir corridas.',
            icon: 'upload',
          },
          {
            id: 'workouts-strength-records',
            title: 'Recordes de força',
            description:
              'Os recordes de musculação ganharam uma aba própria, em cards mais fáceis de ler.',
            icon: 'trophy',
          },
        ],
      },
      {
        title: 'Finanças',
        items: [
          {
            id: 'finances-invested-wealth',
            title: 'Patrimônio investido',
            description:
              'O gráfico da aba Investimentos agora mostra só o valor dos seus investimentos, sem somar o saldo disponível.',
            icon: 'chart',
          },
        ],
      },
    ],
  },
];

/** Entrada mais recente do catálogo (a última), ou `undefined` se vazio. */
export const latestRelease = (
  catalog: readonly Release[] = releases,
): Release | undefined => catalog[catalog.length - 1];

const months = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];
/** Rótulo visível da atualização (ex.: “Versão 1.0.0 · novembro de 2026”). */
export function releaseLabel(release: Release): string {
  const [year, month] = release.id.split('-');
  return `Versão ${release.version} · ${months[Number(month) - 1]} de ${year}`;
}
