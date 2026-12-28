import './features/profile/appearance.css';
import { Activity, lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { AppScreen } from './components/AppScreen';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameSessionView } from './components/GameSessionView';
import { Modal } from './components/Modal';
import { ProfileModal } from './components/ProfileModal';
import { PwaInstallBanner } from './components/PwaInstallBanner';
import { TopNav } from './components/TopNav';
import { computeDailyStreak } from './engine/progress/streak';
import { loadGameProgress, watchGameProgress } from './services/gameProgress';
import { PROGRESS_DIRTY_EVENT, PROGRESS_SYNCED_EVENT } from './services/progressSync';
import { getUiArea } from './components/uiArea';
import { PlayerProvider, usePlayer } from './context/PlayerContext';
import { useWorkspace } from './hooks/useWorkspace';
import { useTabSession } from './features/profile/hooks/useTabSession';
import { SessionChanged } from './features/profile/components/SessionChanged';
import { clearAssistantSession } from './services/tutor';

const AssistantContent = lazy(() =>
  import('./components/assistant/AssistantContent').then((m) => ({ default: m.AssistantContent })),
);

function AppContent() {
  const {
    profile,
    appearance,
    playerId,
    srs,
    selectedWorld,
    recordFormulaResult,
    theme,
    setTheme,
    soundEnabled,
    setSoundEnabled,
    rename,
    signIn,
    signOut,
    isOnline,
    progressSync,
  } = usePlayer();
  const workspace = useWorkspace();
  const {
    dialog,
    showDialog,
    closeDialog,
    showTutor,
    assistant,
    battleVisible,
    battle,
    inMatch,
    activeTab,
    route,
    activeSession,
    revision,
    navigate,
    openSignIn,
    ask,
    launchReview,
    leaveSession,
    openDuels,
    repeatSession,
    enterRoom,
    resumeStudy,
    resetProgress,
  } = workspace;
  const [clock, setClock] = useState(() => ({
    nowMs: Date.now(),
    dailyDate: loadGameProgress(playerId).daily?.date,
  }));
  useEffect(() => {
    const refresh = () =>
      setClock({ nowMs: Date.now(), dailyDate: loadGameProgress(playerId).daily?.date });
    const onProgress = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== playerId) return;
      refresh();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    const unwatchGames = watchGameProgress(playerId, (games) =>
      setClock({ nowMs: Date.now(), dailyDate: games.daily?.date }),
    );
    window.addEventListener(PROGRESS_DIRTY_EVENT, onProgress);
    window.addEventListener(PROGRESS_SYNCED_EVENT, onProgress);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      unwatchGames();
      window.removeEventListener(PROGRESS_DIRTY_EVENT, onProgress);
      window.removeEventListener(PROGRESS_SYNCED_EVENT, onProgress);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [playerId]);
  const streak = useMemo(
    () => computeDailyStreak(srs, clock.nowMs, clock.dailyDate).streak,
    [clock.dailyDate, clock.nowMs, srs],
  );
  return (
    <div
      data-theme={theme}
      data-accent={appearance.accent}
      data-animated={appearance.animated}
      data-focus-mode={activeSession || Boolean(route.mode) ? 'true' : undefined}
      data-area={getUiArea(battleVisible ? undefined : activeSession?.sessionType, activeTab)}
      className="app-shell flex min-h-dvh flex-col bg-page text-ink selection:bg-brand selection:text-on-brand"
    >
      <TopNav
        activeTab={workspace.selection.tab}
        appearance={appearance}
        onSelectTab={workspace.selectTab}
        onAssistant={!showTutor ? undefined : () => showDialog({})}
        profile={profile}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((enabled) => !enabled)}
        onOpenProfile={() => showDialog('profile')}
        onSignIn={openSignIn}
        isOffline={!isOnline}
        streak={streak}
      />

      <div className="app-main flex min-w-0 flex-1 flex-col" aria-busy={workspace.switching}>
        {!activeSession && <PwaInstallBanner />}

        {activeSession && (
          <div hidden={battleVisible}>
            {battle && inMatch && (
              <div
                role="status"
                className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <span>Матч знайдено. Кімната очікує на вас.</span>
                <button type="button" className="ui-btn ui-btn-gold" onClick={enterRoom}>
                  Перейти до дуелі
                </button>
              </div>
            )}
            <GameSessionView
              key={`study-${activeSession.world}-${activeSession.seed}`}
              paused={Boolean(dialog || battleVisible)}
              world={activeSession.world}
              sessionType={activeSession.sessionType}
              tasks={activeSession.tasks}
              recall={activeSession.assembleOnly}
              onRecordFormulaResult={recordFormulaResult}
              onReview={launchReview}
              onProgress={() => navigate('progress')}
              onAsk={inMatch ? undefined : ask}
              onExit={leaveSession}
              onOpenDuels={openDuels}
              onPlayAgain={repeatSession}
            />
          </div>
        )}
        {activeSession && battleVisible && (
          <div className="mx-auto max-w-3xl px-4 pt-4">
            <button type="button" className="ui-btn ui-btn-secondary" onClick={resumeStudy}>
              Повернутися до навчання
            </button>
          </div>
        )}
        <Suspense
          fallback={
            <div className="ui-sheet grid place-items-center" role="status">
              <span className="ui-loader">Завантаження…</span>
            </div>
          }
        >
          <Activity key={revision} mode={!activeSession || battleVisible ? 'visible' : 'hidden'}>
            <AppScreen workspace={workspace} />
          </Activity>
        </Suspense>
      </div>
      {assistant && !inMatch && (
        <Modal onClose={closeDialog} className="tutor-dialog" label="Помічник">
          <Suspense
            fallback={
              <div className="flex items-center justify-between gap-4 p-5">
                <span role="status">Завантаження помічника…</span>
                <button type="button" className="ui-btn ui-btn-secondary" onClick={closeDialog}>
                  Закрити
                </button>
              </div>
            }
          >
            <AssistantContent playerId={playerId} {...assistant} onClose={closeDialog} />
          </Suspense>
        </Modal>
      )}

      {dialog === 'auth' && <AuthModal onClose={closeDialog} onAuthenticated={signIn} />}

      {dialog === 'profile' && (
        <ProfileModal
          profile={profile}
          selectedWorld={selectedWorld}
          srs={srs}
          onClose={closeDialog}
          onRename={rename}
          onSignIn={openSignIn}
          onSignOut={async () => {
            closeDialog();
            clearAssistantSession();
            await signOut();
          }}
          onAssistant={showTutor ? () => showDialog({ settings: true }) : undefined}
          onResetProgress={resetProgress}
          onCustomize={() => navigate('progress', 'profile')}
          progressSync={progressSync}
        />
      )}
    </div>
  );
}

export default function App() {
  const changed = useTabSession();
  if (changed) return <SessionChanged />;
  return (
    <ErrorBoundary>
      <PlayerProvider>
        <AppContent />
      </PlayerProvider>
    </ErrorBoundary>
  );
}
