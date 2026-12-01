import { BrandLogo } from '../shared/components/BrandLogo';
import { ClassGallery } from '../modules/profile/ClassGallery';
import { ProfilePage } from '../modules/profile/ProfilePage';
import { ProfileEditPage } from '../modules/profile/ProfileEditPage';
import { updateProfile } from '../modules/profile/character';
import { realAttributes } from '../modules/gamification/realProgress';
import { GoalsPage } from '../modules/goals/GoalsPage';
import { GoalsSummary } from '../modules/goals/GoalsSummary';
import { dashboardGoals } from '../modules/goals/dashboardGoals';
import { applyGoalCommand } from '../modules/goals/commands';
import type { GoalCommand } from '../modules/goals/types';
import { useUsdQuote } from '../modules/finances/useUsdQuote';
import { useBitcoinQuote } from '../modules/finances/useBitcoinQuote';
import { useMarketQuotes } from '../modules/finances/useMarketQuotes';
import { applyRecordCommand } from '../modules/records/commands';
import type { RecordCommand } from '../modules/records/types';
import { recordMetrics } from '../modules/records/metrics';
import { useToday } from '../modules/records/useToday';
import { displayDate } from '../modules/records/dates';
import { PillarLinks } from '../modules/records/PillarLinks';
import { PillarDisabledNotice } from '../modules/records/PillarDisabledNotice';
import {
  assertPillarCommand,
  isPillarEnabled,
  setPillarEnabled,
} from '../modules/records/pillarModules';
import type { MissionCategory } from '../modules/missions/types';
import { FinancesPage } from '../modules/finances/FinancesPage';
import { WorkoutsPage } from '../modules/workouts/WorkoutsPage';
import { RestPage } from '../modules/rest/RestPage';
import { KnowledgePage } from '../modules/knowledge/KnowledgePage';
import { BookEditPage } from '../modules/knowledge/BookEditPage';
import { usePlayerState, type Persistence } from './usePlayerState';
import { StorageBackups } from './StorageBackups';
import { DataBackup } from './DataBackup';
import { StorageNotice } from './StorageNotice';
import { LegacyStorageNotice } from './LegacyStorageNotice';
import { downloadRaw } from '../shared/storage/backups';
import { ActionButton } from '../shared/components/ActionButton';
import { EvolutionPanel } from '../modules/evolution/EvolutionPanel';
import { StatisticsPage } from '../modules/statistics/StatisticsPage';
import { useEffect, useRef, useState } from 'react';
import { useUrlNavigation } from './useUrlNavigation';
import { Navigation, type View } from './Navigation';
import { QuickActions } from './quick/QuickActions';
import { VoiceCommandButton } from '../modules/voice-commands/VoiceCommandButton';
import { pillarViews } from './views';
import { PlayerHeader } from '../modules/profile/PlayerHeader';
import { AttributesPanel } from '../modules/gamification/AttributesPanel';
import { AchievementsSummary } from '../modules/gamification/achievements/AchievementsSummary';
import { AchievementUnlockNotice } from '../modules/gamification/achievements/AchievementUnlockNotice';
import { useAchievementUnlocks } from '../modules/gamification/achievements/presentation';
import { MetricCard } from '../shared/components/MetricCard';
import { SectionHeading } from '../shared/components/SectionHeading';
import { Icon } from '../shared/components/Icon';
import { sessionsInProgress } from '../modules/workouts/advanced/startSession';
import { WhatsNewDialog } from './whats-new/WhatsNewDialog';
import { WhatsNewEntry } from './whats-new/WhatsNewEntry';
import { useWhatsNew } from './whats-new/useWhatsNew';
import { hasPersonalHistory } from './whats-new/presentation';
import { SettingsPage } from './settings/SettingsPage';
import { SettingsEntry } from './settings/SettingsEntry';
import { useInterfaceSettings } from './settings/interfaceSettings';
import { PillarModulesSettings } from './settings/PillarModulesSettings';

/** Página de cada pilar, para a modulação (Configurações › Pilares). */
const viewPillars: Partial<Record<View, MissionCategory>> = {
  finances: 'Finanças',
  workouts: 'Treinos',
  rest: 'Descanso',
  knowledge: 'Conhecimento',
  bookEdit: 'Conhecimento',
};

const titles: Record<View, string> = {
  home: 'Visão geral',
  goals: 'Quests',
  stats: 'Sua evolução',
  profile: 'Seu personagem',
  profileEdit: 'Editar perfil',
  classes: 'Classes do Life RPG',
  pillars: 'Quatro pilares da vida',
  finances: 'Finanças',
  workouts: 'Treinos',
  rest: 'Descanso',
  knowledge: 'Conhecimento',
  bookEdit: 'Editar livro',
  settings: 'Configurações',
};
const persistenceLabels: Record<Persistence['kind'], string> = {
  loading: 'Carregando registros protegidos…',
  saving: 'Gravação em andamento · aguarde a confirmação',
  saved: 'Registros salvos neste navegador · evolução real',
  session: 'Salvamento local indisponível · alterações apenas nesta sessão',
  protected:
    'Registros salvos protegidos · nada é gravado até você decidir o que fazer',
  conflict: 'Alteração não salva · registros modificados em outra aba',
};
export function App() {
  const today = useToday();
  const { view, navigate, goalId, classSlug, bookId, section } =
    useUrlNavigation();
  const {
    state,
    setState,
    persistence,
    facts,
    reloadStored,
    startFreshKeepingCopy,
    restoreBackup,
    ready,
    legacyChange,
    acknowledgeLegacy,
    copies,
    draftRaw,
    readBackupSource,
    beginBackupImport,
    importBackup,
    whenSaved,
  } = usePlayerState(today);
  // Preferências de apresentação (localStorage próprio, fora dos registros).
  const interfaceSettings = useInterfaceSettings();
  const { showQuickActions, showVoiceCommands } = interfaceSettings.settings;
  const globalActions = showQuickActions || showVoiceCommands;
  // Remonta formulários locais do Perfil e a lista de cópias após restaurar
  // um backup, para não exibirem valores do estado substituído.
  const [dataEpoch, setDataEpoch] = useState(0);
  /** Sessão de treino escolhida nas Ações rápidas (aberta em Treinos). */
  const [sessionFocus, setSessionFocus] = useState<{
    sessionId: string;
    nonce: number;
  }>();
  /** Pedido do comando por voz para abrir o menu de Ações rápidas. */
  const [quickRequest, setQuickRequest] = useState(0);
  // Fora de Treinos o pedido perde efeito: voltar à página não reabre a sessão.
  useEffect(() => {
    if (view !== 'workouts') setSessionFocus(undefined);
  }, [view]);
  const player = state.profile;
  const {
    rewards: goalReward,
    progress,
    activities,
    dedication,
    achievements,
  } = facts;
  const heading = useRef<HTMLHeadingElement>(null);
  // Apresentação de desbloqueio: só para conquistas novas geradas por uma ação
  // do usuário nesta sessão; abrir, importar ou restaurar não anima.
  const unlocks = useAchievementUnlocks(achievements);
  const openAchievements = () => navigate('profile', 'conquistas');
  // Novidades da versão: decididas uma vez, com os registros já carregados;
  // adiadas durante avisos de armazenamento, conquistas e treino em andamento.
  const advanced = state.records.advancedWorkouts;
  const whatsNew = useWhatsNew({
    settled:
      ready && (persistence.kind === 'saved' || persistence.kind === 'saving'),
    existingUser: () => hasPersonalHistory(state),
    blocked:
      !!legacyChange ||
      persistence.kind === 'protected' ||
      persistence.kind === 'conflict' ||
      unlocks.queue.length > 0 ||
      (view === 'workouts' &&
        !!advanced &&
        sessionsInProgress(advanced).length > 0),
  });
  const attributes = realAttributes(dedication);
  const currentMetrics = recordMetrics(state.records, today, dedication);
  function changeRecords(command: RecordCommand): string | null {
    unlocks.markUserAction();
    try {
      // Aplicado sobre o estado mais recente (inclusive de outra aba); erros de
      // validação lançados pelo comando chegam ao formulário. Pilares
      // desativados recusam o comando em qualquer ponto de entrada.
      setState((previous) => {
        assertPillarCommand(previous.modules, command);
        return {
          ...previous,
          records: applyRecordCommand(previous.records, command, today),
        };
      });
      return null;
    } catch (error) {
      return error instanceof Error
        ? error.message
        : 'Não foi possível salvar o registro.';
    }
  }
  function changeGoals(command: GoalCommand): string | null {
    unlocks.markUserAction();
    try {
      setState((previous) => ({
        ...previous,
        goals: applyGoalCommand(previous.goals, command, today),
      }));
      return null;
    } catch (error) {
      return error instanceof Error
        ? error.message
        : 'Não foi possível atualizar a quest.';
    }
  }
  function changePillar(pillar: MissionCategory, enabled: boolean) {
    setState((previous) => {
      try {
        return {
          ...previous,
          modules: setPillarEnabled(previous.modules, pillar, enabled),
        };
      } catch {
        // Último pilar ativo: o interruptor já fica bloqueado na interface.
        return previous;
      }
    });
  }
  const disabledPillars = state.modules.disabledPillars;
  const isViewDisabled = (target: View) => {
    const pillar = viewPillars[target];
    return !!pillar && !isPillarEnabled(state.modules, pillar);
  };
  const viewPillar = viewPillars[view];
  const pillarOff = isViewDisabled(view);
  const recordProps = {
    records: state.records,
    today,
    onCommand: changeRecords,
    whenSaved,
  };
  const bitcoin = useBitcoinQuote(recordProps);
  const usd = useUsdQuote(recordProps);
  const market = useMarketQuotes(recordProps);
  const activeGoals = dashboardGoals(state.goals, state.records, today);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      // Uma seção do Perfil aberta por âncora (#conquistas) recebe o foco.
      const target = section ? document.getElementById(section) : null;
      if (!target) return heading.current?.focus();
      target.focus({ preventScroll: true });
      const reduce = window.matchMedia?.(
        '(prefers-reduced-motion: reduce)',
      ).matches;
      target.scrollIntoView?.({
        block: 'start',
        behavior: reduce ? 'auto' : 'smooth',
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [view, goalId, classSlug, section, ready]);
  if (!ready)
    return (
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto max-w-[1480px] px-5 py-9"
      >
        <section
          className="panel record-section"
          role={persistence.kind === 'loading' ? 'status' : 'alert'}
        >
          <h1>
            {persistence.kind === 'loading'
              ? 'Carregando seus registros'
              : 'Não foi possível acessar os registros protegidos'}
          </h1>
          <p className="record-hint">
            {persistence.kind === 'loading'
              ? 'Aguarde a validação do armazenamento deste navegador.'
              : 'Os dados existentes não foram substituídos. Nenhum jogador novo foi gravado. Tente novamente para continuar.'}
          </p>
          {persistence.kind !== 'loading' && (
            <ActionButton
              onClick={() => {
                void reloadStored();
              }}
            >
              Tentar novamente
            </ActionButton>
          )}
        </section>
      </main>
    );
  return (
    <div
      className={`app-shell view-${view}`}
      data-floating-actions={globalActions ? undefined : 'none'}
    >
      <a className="skip-link" href="#main">
        Pular para o conteúdo
      </a>
      <Navigation current={view} onNavigate={navigate}>
        {/* Botões globais conforme as preferências; sem nenhum ativo, o grupo
            não é montado e não reserva espaço. Desativar o Comando por voz
            desmonta o botão, cuja limpeza encerra a escuta (`stopListening`). */}
        {globalActions && (
          <div className="global-actions">
            {showQuickActions && (
              <QuickActions
                records={state.records}
                today={today}
                onCommand={changeRecords}
                whenSaved={whenSaved}
                disabledPillars={disabledPillars}
                onNavigate={navigate}
                openRequest={quickRequest}
                onOpenSession={(sessionId) => {
                  setSessionFocus((previous) => ({
                    sessionId,
                    nonce: (previous?.nonce ?? 0) + 1,
                  }));
                  navigate('workouts');
                }}
              />
            )}
            {showVoiceCommands && (
              <VoiceCommandButton
                records={state.records}
                today={today}
                onCommand={changeRecords}
                whenSaved={whenSaved}
                {...(showQuickActions
                  ? { onOpenQuickActions: () => setQuickRequest((n) => n + 1) }
                  : {})}
              />
            )}
          </div>
        )}
      </Navigation>
      <div className="min-w-0 lg:ml-60">
        <header className="topbar flex items-center justify-between gap-4 border-b border-white/[0.06] px-5 py-4 sm:px-8 lg:px-10">
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="lg:hidden">
              <BrandLogo compact />
            </span>
            <span className="hidden sm:inline">Área do jogador</span>
            <Icon name="chevron" size={12} />
            <span className="text-foreground">
              {view === 'home'
                ? 'Início'
                : view === 'stats'
                  ? 'Estatísticas'
                  : view === 'profile'
                    ? 'Perfil'
                    : titles[view]}
            </span>
          </div>
          <span className="flex items-center gap-2 rounded-full border border-white/10 px-2.5 py-1 font-mono text-[10px] text-muted">
            <span className="size-1.5 rounded-full bg-red-400" />
            <span className="sm:hidden">LOCAL</span>
            <span className="hidden sm:inline">SALVAMENTO LOCAL</span>
          </span>
        </header>
        <main
          id="main"
          tabIndex={-1}
          // Espaço inferior para a navegação e, se houver, os botões flutuantes.
          className={`mx-auto max-w-[1480px] px-5 ${globalActions ? 'pb-44' : 'pb-28'} pt-7 sm:px-8 lg:px-10 lg:pb-8 lg:pt-9`}
        >
          <StorageNotice
            persistence={persistence}
            today={today}
            onReload={reloadStored}
            onStartFresh={startFreshKeepingCopy}
            onDownloadDraft={() =>
              downloadRaw(draftRaw(), 'life-rpg-alteracao-nao-salva.json')
            }
          />
          {legacyChange && (
            <LegacyStorageNotice
              change={legacyChange}
              onAcknowledge={acknowledgeLegacy}
            />
          )}
          <div className="page-intro mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1
                ref={heading}
                tabIndex={-1}
                className="w-fit text-3xl font-semibold tracking-tight sm:text-4xl"
              >
                {titles[view]}
                <span aria-hidden="true" className="text-primary">
                  .
                </span>
              </h1>
              {view === 'settings' && (
                <p className="mt-2 text-sm text-muted">
                  Personalize sua experiência e gerencie seus dados.
                </p>
              )}
            </div>
          </div>
          <div className="view-content" key={view}>
            {view === 'home' && (
              <PlayerHeader
                player={player}
                character={state.character}
                progress={progress}
                dedication={dedication}
                onOpenEvolution={() => navigate('stats')}
              />
            )}
            {view === 'stats' && (
              <StatisticsPage
                records={state.records}
                activities={activities}
                today={today}
                onNavigate={navigate}
                achievements={
                  <AchievementsSummary
                    achievements={achievements}
                    onOpen={openAchievements}
                  />
                }
                radar={
                  <EvolutionPanel
                    activities={activities}
                    referenceDate={displayDate(today)}
                    period={state.preferences.radarPeriod}
                    onPeriodChange={(radarPeriod) =>
                      setState((previous) => ({
                        ...previous,
                        preferences: { ...previous.preferences, radarPeriod },
                      }))
                    }
                  />
                }
              />
            )}
            {view === 'home' && (
              <>
                <section
                  aria-label="Pilares da jornada"
                  className="pillars mb-6"
                >
                  <SectionHeading title="Seus quatro pilares">
                    <span className="flex items-center gap-1.5 text-xs text-muted">
                      <span className="size-1 rounded-full bg-primary" />
                      Seus registros · dedicação recente
                    </span>
                  </SectionHeading>
                  <div className="metrics-grid grid grid-cols-2 gap-3 xl:grid-cols-4">
                    {currentMetrics.map((metric) => (
                      <MetricCard
                        key={metric.id}
                        metric={metric}
                        inactive={isViewDisabled(metric.id as View)}
                        onOpen={() => navigate(metric.id as View)}
                      />
                    ))}
                  </div>
                </section>
                <div
                  className={`dashboard-secondary${activeGoals.length ? ' dashboard-secondary--with-goals' : ''}`}
                >
                  <GoalsSummary
                    items={activeGoals}
                    onOpen={() => navigate('goals')}
                    onOpenGoal={(id) => navigate('goals', id)}
                  />
                  <AchievementsSummary
                    achievements={achievements}
                    onOpen={openAchievements}
                  />
                </div>
                <div className="home-attributes">
                  <AttributesPanel attributes={attributes} />
                </div>
              </>
            )}
            {pillarViews.includes(view) && (
              <PillarLinks
                current={view}
                navigate={navigate}
                disabled={disabledPillars}
              />
            )}
            {pillarOff && viewPillar && (
              <PillarDisabledNotice
                pillar={viewPillar}
                onOpenSettings={() => navigate('settings')}
              />
            )}
            {view === 'goals' && (
              <GoalsPage
                selectedGoalId={goalId}
                onShowAll={() => navigate('goals')}
                state={state.goals}
                records={state.records}
                today={today}
                onCommand={changeGoals}
                rewards={goalReward.entries}
              />
            )}
            {view === 'finances' && !pillarOff && (
              <FinancesPage
                {...recordProps}
                quoteError={bitcoin.error}
                quoteStale={bitcoin.stale}
                usdError={usd.error}
                usdStale={usd.stale}
                market={market}
              />
            )}
            {view === 'workouts' && !pillarOff && (
              <WorkoutsPage {...recordProps} sessionFocus={sessionFocus} />
            )}
            {view === 'rest' && !pillarOff && <RestPage {...recordProps} />}
            {view === 'knowledge' && !pillarOff && (
              <KnowledgePage
                {...recordProps}
                onEditBook={(id) => navigate('bookEdit', id)}
              />
            )}
            {view === 'bookEdit' && !pillarOff && (
              <BookEditPage
                key={`book-edit-${bookId}-${dataEpoch}`}
                {...recordProps}
                bookId={bookId}
                onBack={() => navigate('knowledge')}
              />
            )}
            {view === 'classes' && (
              <ClassGallery
                classId={state.character.classification.current}
                level={progress.level}
                disabledPillars={disabledPillars}
                selected={classSlug}
                onOpen={(character) => navigate('classes', character)}
                onShowAll={() => navigate('classes')}
                onBack={() => navigate('profile')}
              />
            )}
            {view === 'profile' && (
              // Mesmo espaçamento entre seções das páginas dos pilares.
              <div className="profile-page">
                <ProfilePage
                  key={`profile-${dataEpoch}`}
                  state={state}
                  facts={facts}
                  onOpenEvolution={() => navigate('stats')}
                  onExploreClasses={() => navigate('classes')}
                  onEditProfile={() => navigate('profileEdit')}
                  highlightAchievements={section === 'conquistas'}
                />
                <SettingsEntry onOpen={() => navigate('settings')} />
                {whatsNew.release && (
                  <WhatsNewEntry onOpen={whatsNew.openManually} />
                )}
              </div>
            )}
            {view === 'profileEdit' && (
              <ProfileEditPage
                key={`profile-edit-${dataEpoch}`}
                profile={state.profile}
                onSave={(changes) => {
                  try {
                    // Valida antes de gravar; o erro volta ao campo.
                    updateProfile(state, changes);
                    setState((previous) => updateProfile(previous, changes));
                    return null;
                  } catch (error) {
                    return error instanceof Error
                      ? error.message
                      : 'Confira os dados do perfil.';
                  }
                }}
                onBack={() => navigate('profile')}
              />
            )}
            {view === 'settings' && (
              <SettingsPage
                settings={interfaceSettings.settings}
                persisted={interfaceSettings.persisted}
                onChange={interfaceSettings.update}
                onBack={() => navigate('profile')}
              >
                <PillarModulesSettings
                  modules={state.modules}
                  onChange={changePillar}
                />
                {/* Local principal de backups: mesmos componentes e comandos
                    que antes ficavam no Perfil, sem outro formato de arquivo. */}
                <DataBackup
                  readSource={readBackupSource}
                  beginImport={beginBackupImport}
                  onImport={importBackup}
                  onImported={() => setDataEpoch((n) => n + 1)}
                />
                <StorageBackups
                  key={`copies-${dataEpoch}`}
                  onRestore={restoreBackup}
                  {...(copies ? { copyStore: copies } : {})}
                />
              </SettingsPage>
            )}
          </div>
          <AchievementUnlockNotice
            queue={unlocks.queue}
            onNext={unlocks.next}
            onClose={unlocks.dismissAll}
            {...(view === 'profile' ? {} : { onOpenGallery: openAchievements })}
          />
          {whatsNew.open && whatsNew.release && (
            <WhatsNewDialog
              release={whatsNew.release}
              onClose={whatsNew.close}
              returnFocus={() => heading.current}
            />
          )}
          <footer className="mt-9 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-5 text-[11px] text-muted">
            <span>{persistenceLabels[persistence.kind]}</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
