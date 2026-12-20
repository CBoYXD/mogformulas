import { lazy, useEffect, useMemo, useRef } from 'react';
import { BookOpen, Gamepad2, GraduationCap } from 'lucide-react';
import type { DuelPage } from '../types/battle';
import { usePlayer } from '../context/PlayerContext';
import type { Workspace } from '../hooks/useWorkspace';
import { useBotDuel } from '../features/competition/hooks/useBotDuel';
import type { BattleActions } from '../features/competition/engine/commands';
import { CORE_FORMULA_MAP } from '../data/curatedCatalog';
import { soundEngine } from '../services/sound';

const CurriculumView = lazy(() =>
  import('./CurriculumView').then((m) => ({ default: m.CurriculumView })),
);
const DuelsHub = lazy(() => import('./DuelsHub').then((m) => ({ default: m.DuelsHub })));
const FriendsHub = lazy(() => import('./FriendsHub').then((m) => ({ default: m.FriendsHub })));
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

const LEARN_TABS = [
  { id: 'courses', label: 'Курси', icon: GraduationCap },
  { id: 'curriculum', label: 'Довідник', icon: BookOpen },
  { id: 'games', label: 'Тренування', icon: Gamepad2 },
] as const;

export interface JoinCodeRefs {
  joinedCode: string | null;
  promptedSignInCode: string | null;
}

export function resolveJoinCodeAction(
  refs: JoinCodeRefs,
  code: string | undefined,
  isAuthenticated: boolean,
  connection: string,
): 'open-sign-in' | 'join-room' | 'noop' {
  if (!code) {
    refs.joinedCode = null;
    refs.promptedSignInCode = null;
    return 'noop';
  }
  if (refs.joinedCode && refs.joinedCode !== code) {
    refs.joinedCode = null;
  }
  if (refs.promptedSignInCode && refs.promptedSignInCode !== code) {
    refs.promptedSignInCode = null;
  }
  if (refs.joinedCode === code) return 'noop';
  if (!isAuthenticated) {
    if (refs.promptedSignInCode === code) return 'noop';
    refs.promptedSignInCode = code;
    return 'open-sign-in';
  }
  refs.promptedSignInCode = null;
  if (connection === 'open') {
    refs.joinedCode = code;
    return 'join-room';
  }
  return 'noop';
}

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
  const botDuel = useBotDuel(profile.isAuthenticated ? profile.uid : null);
  const lastNavId = useRef(navigationId);
  const joinedCodeRef = useRef<string | null>(null);
  const promptedSignInCodeRef = useRef<string | null>(null);
  const startingBot = useRef(false);
  useEffect(() => {
    if (lastNavId.current !== navigationId) {
      lastNavId.current = navigationId;
      if (startingBot.current) {
        startingBot.current = false;
      } else {
        botDuel.leave();
      }
    }
  }, [navigationId, botDuel]);

  useEffect(() => {
    const code = route.joinCode;
    const refs: JoinCodeRefs = {
      joinedCode: joinedCodeRef.current,
      promptedSignInCode: promptedSignInCodeRef.current,
    };
    const action = resolveJoinCodeAction(
      refs,
      code,
      profile.isAuthenticated,
      battleSocket.connection,
    );
    joinedCodeRef.current = refs.joinedCode;
    promptedSignInCodeRef.current = refs.promptedSignInCode;
    if (action === 'open-sign-in') {
      openSignIn();
    } else if (action === 'join-room' && code) {
      battleSocket.actions.joinRoom(code);
      navigate('duels');
    }
  }, [
    battleSocket.actions,
    battleSocket.connection,
    navigate,
    openSignIn,
    profile.isAuthenticated,
    route.joinCode,
  ]);

  const botActions = useMemo<BattleActions>(
    () => ({
      queueJoin: () => {},
      queueLeave: () => {},
      createRoom: () => {},
      joinRoom: () => {},
      switchTeam: () => {},
      setReady: () => {},
      leaveRoom: botDuel.leave,
      requestHint: () => {},
      submitAnswer: botDuel.answer,
      retrySettlement: () => {},
    }),
    [botDuel.answer, botDuel.leave],
  );
  const openDuelPage = (page: DuelPage) => navigate('duels', page === 'play' ? undefined : page);
  const reviewBattle = (ids: string[]) => {
    navigate('progress');
    launchReview(ids);
  };
  if (botDuel.view && activeTab === 'duels' && !route.duelPage) {
    return (
      <BattleView
        key={'bot-' + botDuel.view.seed}
        playerId={playerId}
        onCourse={openCourse}
        onReview={reviewBattle}
        onPage={openDuelPage}
        onRematch={botDuel.rematch}
        onAsk={botDuel.view.status === 'finished' ? ask : undefined}
        battle={botDuel.view}
        connection="open"
        syncedAt={botDuel.syncedAt}
        error={null}
        actions={botActions}
      />
    );
  }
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

  const learnNav = (
    <div className="learn-subnav-wrap">
      <nav aria-label="Розділи навчання" className="learn-subnav">
        {LEARN_TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            data-testid={`learn-tab-${id}`}
            aria-current={activeTab === id ? 'page' : undefined}
            onClick={() => navigate(id)}
          >
            <Icon size={16} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );

  switch (activeTab) {
    case 'courses':
      return (
        <>
          {!route.position && learnNav}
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
        </>
      );
    case 'games':
      return (
        <>
          {!route.mode && learnNav}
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
              else if (page === 'friends') navigate('friends');
              else openDuelPage(page);
            }}
            onModeChange={changeMode}
            onRanked={openMinute}
            onClassic={(ids) => launchSession(ids ?? selectedTopicIds)}
            onDuels={openDuels}
            onReview={launchReview}
            onCourse={openCourse}
            onAsk={inMatch ? undefined : ask}
            onRecord={recordFormulaResult}
          />
        </>
      );
    case 'progress':
      return <ProgressArea key={playerId} workspace={workspace} />;
    case 'curriculum':
      return (
        <>
          {learnNav}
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
        </>
      );
    case 'friends':
      return (
        <FriendsHub
          profile={profile}
          srs={srs}
          connection={battleSocket.connection}
          inQueue={Boolean(battleSocket.queue)}
          error={battleSocket.error}
          actions={battleSocket.actions}
          onSignIn={openSignIn}
          onCourse={openCourse}
          onReview={reviewBattle}
          onOpenRoom={() => openDuelPage('play')}
        />
      );
    case 'duels':
      return (
        <DuelsHub
          page={route.duelPage ?? 'play'}
          onPage={openDuelPage}
          selectedWorld={selectedWorld}
          onSelectWorld={(world) => {
            soundEngine.playClick();
            setSelectedWorld(world);
          }}
          onOpenTutorial={() => launchSession(selectedTopicIds)}
          onPracticeMistakes={(ids) => launchReview(ids)}
          onPlayBot={(format, topic, difficulty, botId) => {
            soundEngine.playClick();
            if (route.duelPage) {
              startingBot.current = true;
              openDuelPage('play');
            }
            botDuel.start({
              botId,
              format,
              topic,
              difficulty,
              playerName: profile.callsign || 'Ви',
              playerRating: profile.onlineRatingPoints,
            });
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
