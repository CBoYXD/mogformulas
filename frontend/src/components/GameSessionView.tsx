import React, { useLayoutEffect, lazy, Suspense, useState } from 'react';
import { WORLD_MAP } from '../data/topics';
import type { GameTask, SessionType, WorldMode } from '../types/curriculum';
import { ProgressTimerBar } from './session/ProgressTimerBar';
import { QuestionStep } from './session/QuestionStep';
import { SessionHud } from './session/SessionHud';
import { SessionResults } from './session/SessionResults';
import { TaskCard } from './session/TaskCard';
import { useSessionBodyState } from './session/useSessionBodyState';
import { useSessionKeyboard } from './session/useSessionKeyboard';
import { useSessionProgress } from './session/useSessionProgress';
import { useTaskAnswer } from './session/useTaskAnswer';
import { WORLD_THEMES } from './session/worldThemes';

const RecallCard = lazy(() => import('./session/RecallCard'));
interface GameSessionViewProps {
  recall?: boolean;
  paused: boolean;
  world: WorldMode;
  sessionType: SessionType;
  tasks: GameTask[];
  onReview: (ids: string[]) => void;
  onProgress: () => void;
  onAsk?: (question: string, formulaId?: string, context?: string) => void;
  onRecordFormulaResult: import('../engine/progress/review').RecordReview;
  onExit: () => void;
  onOpenDuels: () => void;
  onPlayAgain: () => void;
}

interface RoundProps extends Pick<
  GameSessionViewProps,
  'recall' | 'world' | 'paused' | 'onAsk' | 'onExit' | 'onRecordFormulaResult'
> {
  task: GameTask;
  isPractice: boolean;
  onNext: () => void;
  recordAnswer: (correct: boolean) => void;
}

function ClassicRound({
  recall,
  task: currentTask,
  world,
  paused,
  isPractice,
  onAsk,
  onNext,
  onExit,
  recordAnswer,
  onRecordFormulaResult,
}: RoundProps) {
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  const [writing, setWriting] = useState(Boolean(recall && currentTask.correctSequence));
  const theme = WORLD_THEMES[world];
  const worldCfg = WORLD_MAP[world];
  const answer = useTaskAnswer({ task: currentTask, paused, recordAnswer, onRecordFormulaResult });
  const { feedback } = answer;
  useSessionKeyboard({
    paused,
    task: currentTask,
    answered: Boolean(feedback),
    onExit,
    onNext,
    onSelectOption: answer.handleSelectOption,
  });
  return (
    <TaskCard
      theme={theme}
      phase="question"
      shake={false}
      actionVerb={worldCfg.actionVerb}
      difficulty={currentTask.difficulty}
      showStepTwo={false}
      isPractice={isPractice}
    >
      {writing ? (
        <Suspense
          fallback={
            <p role="status" className="py-6">
              Готуємо аркуш…
            </p>
          }
        >
          <RecallCard
            task={currentTask}
            feedback={feedback}
            onAssemble={() => setWriting(false)}
            onRate={answer.rateRecall}
            onNext={onNext}
          />
        </Suspense>
      ) : (
        <QuestionStep
          world={world}
          theme={theme}
          task={currentTask}
          feedback={feedback}
          selectedTokens={answer.selectedTokens}
          numericInput={answer.numericInput}
          inputRef={answer.inputRef}
          isPractice={isPractice}
          onSelectOption={answer.handleSelectOption}
          onAddToken={answer.addToken}
          onRemoveToken={answer.removeToken}
          onMoveToken={answer.moveToken}
          onClearTokens={answer.clearTokens}
          onSubmitTokens={answer.handleSubmitTokens}
          onNumericChange={answer.setNumericInput}
          onKeyPress={answer.appendKey}
          onErase={answer.eraseKey}
          onSubmitNumeric={answer.handleSubmitNumeric}
          onInterrogationChoice={answer.handleInterrogationChoice}
          onNext={onNext}
        />
      )}
      {feedback && onAsk && (
        <button
          type="button"
          className="ui-link mt-4 text-mark"
          onClick={() => {
            const selected = writing
              ? undefined
              : (currentTask.options?.find((o) => o.id === feedback.selectedOptionId)?.label ??
                (currentTask.tokens
                  ? answer.selectedTokens.map((i) => currentTask.tokens![i]).join(' ')
                  : undefined) ??
                answer.numericInput);
            onAsk(
              feedback.correct
                ? 'Поясни кроки розв’язання й запропонуй схоже завдання.'
                : 'Допоможи знайти помилку крок за кроком.',
              currentTask.formulaId,
              [
                currentTask.questionText,
                currentTask.numericPromptLatex ?? currentTask.lhsLatex,
                selected && 'Моя відповідь: ' + selected,
                currentTask.answerDisplayLatex,
                currentTask.explanation,
              ]
                .filter(Boolean)
                .join('\n'),
            );
          }}
        >
          Розібрати з помічником
        </button>
      )}
    </TaskCard>
  );
}

/** Untimed practice has a single answer step and no game actions, lives or points. */
export const GameSessionView: React.FC<GameSessionViewProps> = ({
  recall,
  paused,
  world,
  sessionType,
  tasks,
  onReview,
  onProgress,
  onAsk,
  onRecordFormulaResult,
  onExit,
  onOpenDuels,
  onPlayAgain,
}) => {
  const theme = WORLD_THEMES[world];
  const worldCfg = WORLD_MAP[world];
  const progress = useSessionProgress(tasks);
  const { index, finished, answers, correctCount, errors } = progress;
  const currentTask = tasks[index];
  const isPractice = sessionType === 'practice' || Boolean(currentTask?.id.startsWith('prob-'));
  useSessionBodyState(finished);

  if (finished)
    return (
      <SessionResults
        theme={theme}
        correctCount={correctCount}
        answeredCount={answers.length}
        errors={errors}
        onProgress={onProgress}
        onReview={onReview}
        isPractice={isPractice}
        onExit={onExit}
        onOpenDuels={onOpenDuels}
        onPlayAgain={onPlayAgain}
      />
    );
  const progressBar = (
    <ProgressTimerBar
      index={index}
      taskCount={tasks.length}
      accentHex={worldCfg.accentHex}
      showTimer={false}
      timeLeftMs={0}
      timeLimitSec={currentTask.timeLimitSec}
    />
  );
  return (
    <div
      data-testid="game-session-stage"
      data-world={world}
      data-phase="question"
      className={theme.pageBg + ' max-sm:!pt-2'}
    >
      <div className="mx-auto max-w-4xl">
        <SessionHud
          index={index}
          taskCount={tasks.length}
          isPractice={isPractice}
          onExit={onExit}
        />
        {progressBar}
        <ClassicRound
          recall={recall}
          key={currentTask.id}
          task={currentTask}
          isPractice={isPractice}
          world={world}
          onAsk={onAsk}
          onRecordFormulaResult={onRecordFormulaResult}
          recordAnswer={progress.recordAnswer}
          onNext={progress.advance}
          onExit={onExit}
          paused={paused}
        />
      </div>
    </div>
  );
};
