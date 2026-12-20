import { lazy } from 'react';
import type { DuelPage } from '../types/battle';
import { usePlayer } from '../context/PlayerContext';
import type { Workspace } from '../hooks/useWorkspace';
import { CORE_FORMULA_MAP } from '../data/curatedCatalog';
import { soundEngine } from '../services/sound';

const CurriculumView = lazy(() =>
  import('./CurriculumView').then((m) => ({ default: m.CurriculumView })),
);
const DuelsHub = lazy(() => import('./DuelsHub').then((m) => ({ default: m.DuelsHub })));
const LeaderboardView = lazy(() =>
  import('./LeaderboardView').then((m) => ({ default: m.LeaderboardView })),
);
const RankedMinute = lazy(() =>
  import('./RankedMinute').then((m) => ({ default: m.RankedMinute })),
);
const BattleView = lazy(() =>
  import('./battle/BattleView').then((m) => ({ default: m.BattleView })),
);
const CoursesView = lazy(() =>
  import('./courses/CoursesView').then((m) => ({ default: m.CoursesView })),
);
const GamesView = lazy(() => import('./games/GamesView').then((m) => ({ default: m.GamesView })));
const ProgressArea = lazy(() =>
  import('./progress/ProgressArea').then((m) => ({ default: m.ProgressArea })),
);

export function AppScreen({ workspace }: { workspace: Workspace }) {
  const {
    profile,
    playerId,
    srs,
    recordFormulaResult,
    selectedWorld,
    setSelectedWorld,
    selectedTopicIds,
    setSelectedTopicIds,
  } = usePlayer();
  const {
    battle,
    battleSocket,
    inMatch,
    activeTab,
    navigationId,
    route,
    isMinute,
    navigate,
    changeMode,
    updateLesson,
    openCourse,
    openMinute,
    openDuels,
    openSignIn,
    ask,
    launchSession,
    launchReview,
  } = workspace;
  const openDuelPage = (page: DuelPage) => navigate('duels', page === 'play' ? undefined : page);
  const reviewBattle = (ids: string[]) => {
    navigate('progress');
    launchReview(ids);
  };
  if (battle && activeTab === 'duels' && (inMatch || !route.duelPage)) {
    return (
      <BattleView
        key={battle.roomCode + battle.seed}
        playerId={playerId}
        onCourse={openCourse}
        onReview={reviewBattle}
        onPage={openDuelPage}
        onAsk={!inMatch ? ask : undefined}
        battle={battle}
        connection={battleSocket.connection}
        syncedAt={battleSocket.syncedAt}
        error={battleSocket.error}
        actions={battleSocket.actions}
      />
    );
  }

  switch (activeTab) {
    case 'courses':
      return (
        <CoursesView
          playerId={playerId}
          key={playerId + '-' + navigationId}
          position={route.position}
          onPosition={updateLesson}
          topicId={route.topicId}
          formulaId={route.formulaId}
          onPractice={(topic, type) => launchSession([topic], type)}
          onAsk={ask}
          onRecall={(id) => launchReview([id], true)}
          onReview={(id, ok, ms, answer, expected, question, explanation, prompt, hinted) =>
            recordFormulaResult(
              id,
              ok,
              ms,
              answer,
              expected,
              question,
              'lesson',
              explanation,
              prompt,
              undefined,
              { hinted },
            )
          }
        />
      );
    case 'games':
      return (
        <GamesView
          key={playerId + '-' + navigationId}
          playerId={playerId}
          topicIds={selectedTopicIds}
          initialMode={route.mode}
          initialTopicId={route.topicId}
          initialFormulaId={route.formulaId}
          srs={srs}
          onExplore={(page) => {
            if (page === 'memory' || page === 'collection') navigate('progress', page);
            else openDuelPage(page);
          }}
          onModeChange={changeMode}
          onRanked={openMinute}
          onClassic={(ids) => launchSession(ids ?? selectedTopicIds)}
          onDuels={openDuels}
          onTreasureDuel={() => {
            setSelectedWorld('treasure');
            openDuels();
          }}
          onReview={launchReview}
          onCourse={openCourse}
          onAsk={inMatch ? undefined : ask}
          onRecord={recordFormulaResult}
        />
      );
    case 'progress':
      return <ProgressArea key={playerId} workspace={workspace} />;
    case 'curriculum':
      return (
        <CurriculumView
          playerId={playerId}
          selectedTopicIds={selectedTopicIds}
          onChangeSelectedTopics={setSelectedTopicIds}
          onStartWithTopics={(topicIds, type) => {
            setSelectedTopicIds(topicIds);
            launchSession(topicIds, type);
          }}
          onCourse={openCourse}
          onAsk={inMatch ? undefined : ask}
          srs={srs}
          onRecall={(id) => launchReview([id], true)}
          onPassport={(id) => navigate('progress', 'memory', id)}
          onFlashcardReview={(formulaId, known) =>
            recordFormulaResult(
              formulaId,
              known,
              3500,
              undefined,
              CORE_FORMULA_MAP[formulaId]?.latex,
              undefined,
              'recall',
            )
          }
        />
      );
    case 'duels':
      return (
        <DuelsHub
          page={route.duelPage ?? 'play'}
          onPage={openDuelPage}
          srs={srs}
          onCourse={openCourse}
          onReview={reviewBattle}
          selectedWorld={selectedWorld}
          onSelectWorld={(world) => {
            soundEngine.playClick();
            setSelectedWorld(world);
          }}
          onOpenTutorial={(world) => {
            if (world === 'classic') launchSession(selectedTopicIds);
            else
              navigate(
                'games',
                world === 'sapper' ? 'reactor' : world === 'terminal' ? 'blitz' : 'treasure',
              );
          }}
          profile={profile}
          connection={battleSocket.connection}
          queue={battleSocket.queue}
          queueNotice={battleSocket.queueNotice}
          syncedAt={battleSocket.syncedAt}
          error={battleSocket.error}
          actions={battleSocket.actions}
          onSignIn={openSignIn}
        />
      );
    default:
      if (isMinute)
        return (
          <RankedMinute
            onRecord={recordFormulaResult}
            onReview={launchReview}
            onCourse={openCourse}
            key={playerId}
            uid={profile.uid}
            onSignIn={openSignIn}
            onClose={() => navigate('leaderboard')}
            onAsk={inMatch ? undefined : ask}
            blocked={inMatch || !!battleSocket.queue}
          />
        );
      return <LeaderboardView onMinute={openMinute} profile={profile} onSignIn={openSignIn} />;
  }
}
