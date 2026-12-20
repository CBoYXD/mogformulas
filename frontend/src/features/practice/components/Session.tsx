import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Modal } from '../../../components/Modal';
import type { RecordReview } from '../../../engine/progress/review';
import type { SessionPlan } from '../engine/tasks';
import { usePracticeSession } from '../hooks/usePracticeSession';
import { modes } from '../modes';
import { PracticeMark } from './PracticeMark';
import { Blocks } from './Blocks';
import { Feedback } from './Feedback';
import { Pairs } from './Pairs';
import { Choices, Preview, Truth } from './Questions';
import { Results, type ReviewLinks } from './Results';
import { Timer } from './Timer';

export function Session({
  plan,
  onRecord,
  exit,
  replay,
  configure,
  ...links
}: ReviewLinks & {
  plan: SessionPlan;
  onRecord: RecordReview;
  exit: () => void;
  replay: () => void;
  configure: () => void;
}) {
  const { state, task, dispatch, timeout } = usePracticeSession(plan, onRecord);
  const [confirm, setConfirm] = useState(false);
  const { phase, step, deadline, since, feedback, history } = state;
  const locked = phase === 'feedback';
  const done = phase === 'finished';
  const attempt = feedback[0];

  function question() {
    if (task.mode === 'pairs')
      return (
        <Pairs
          task={task}
          locked={locked}
          startedAt={since}
          submit={(board) => dispatch({ type: 'submit', input: { type: 'pairs', board } })}
        />
      );
    if (phase === 'preview')
      return <Preview card={task.card} hide={() => dispatch({ type: 'hide' })} />;
    if (task.mode === 'truth')
      return (
        <Truth
          task={task}
          attempt={attempt}
          answer={(selected) => dispatch({ type: 'submit', input: { type: 'truth', selected } })}
        />
      );
    if ('options' in task)
      return (
        <Choices
          task={task}
          attempt={attempt}
          answer={(index) => dispatch({ type: 'submit', input: { type: 'choice', index } })}
        />
      );
    return (
      <Blocks
        task={task}
        locked={locked}
        hinted={state.hinted}
        correct={attempt?.correct}
        hint={() => dispatch({ type: 'hint' })}
        submit={(selected) => dispatch({ type: 'submit', input: { type: 'blocks', selected } })}
      />
    );
  }

  return (
    <>
      <header className="pp-top">
        <button
          className="ui-icon-btn"
          type="button"
          aria-label="До тренувань"
          onClick={() => {
            if (done || state.last) exit();
            else setConfirm(true);
          }}
        >
          <ArrowLeft size={18} />
        </button>
        <PracticeMark mode={plan.mode} />
        <h1 className="ui-title">{modes[plan.mode].title}</h1>
        {!done && task.mode !== 'pairs' && (
          <strong className="pp-count">
            {step + 1} / {plan.total}
          </strong>
        )}
      </header>
      {done ? (
        <Results state={state} replay={replay} configure={configure} exit={exit} {...links} />
      ) : (
        <section className="pp-stage ui-panel" key={step}>
          {task.mode !== 'pairs' && (
            <div className="pp-position">
              <span>{task.card.topicTitle}</span>
              <span>Правильно · {history.filter((row) => row.correct).length}</span>
            </div>
          )}
          {task.mode === 'marathon' && (
            <div className="pp-route" aria-hidden="true">
              {Array.from({ length: plan.total }, (_, i) => (
                <span
                  key={i}
                  data-status={
                    history[i] ? (history[i].correct ? 'hit' : 'miss') : i === step ? 'now' : 'next'
                  }
                />
              ))}
            </div>
          )}
          {deadline !== undefined && <Timer deadline={deadline} since={since} onExpire={timeout} />}
          {question()}
          {locked && <Feedback state={state} next={() => dispatch({ type: 'next' })} />}
        </section>
      )}
      {confirm && (
        <Modal
          label="Вийти з тренування?"
          onClose={() => setConfirm(false)}
          closeOnBackdrop
          className="max-w-sm"
        >
          <section className="grid gap-4 p-5">
            <h2 className="ui-heading text-lg">Вийти з тренування?</h2>
            <p className="text-sm text-ink-2">
              Зараховані відповіді збережуться. Незавершену спробу доведеться почати заново.
            </p>
            <div className="pp-controls">
              <button
                type="button"
                className="ui-btn ui-btn-gold"
                onClick={() => setConfirm(false)}
              >
                Продовжити
              </button>
              <button type="button" className="ui-btn ui-btn-secondary" onClick={exit}>
                Вийти
              </button>
            </div>
          </section>
        </Modal>
      )}
    </>
  );
}
