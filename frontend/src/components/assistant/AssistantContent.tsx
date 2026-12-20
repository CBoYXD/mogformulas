import { useSyncExternalStore, useState } from 'react';
import {
  BookOpen,
  Calculator,
  MessageCircleQuestion,
  PenLine,
  Settings2,
  Sparkles,
  X,
} from 'lucide-react';
import type { FormulaItem } from '../../types/curriculum';
import { getConnection, subscribeConnection, type Mode } from '../../services/tutor';
import { findGuideFormula, inferMode, tutorContext } from '../../engine/assistant/studySupport';
import { Guide } from './Guide';
import { StepChecker } from './StepChecker';
import { Chat, prompts } from './Chat';
import { Settings } from './Settings';
import { Scratchpad } from './Scratchpad';
import './assistant.css';

interface Props {
  playerId?: string;
  onClose: () => void;
  question?: string;
  formulaId?: string;
  context?: string;
  settings?: boolean;
}

const tools = [
  ['guide', 'Довідка', BookOpen],
  ['verify', 'Перевірка', Calculator],
  ['write', 'Чернетка', PenLine],
  ['chat', 'ШІ-репетитор', Sparkles],
] as const;
type Tab = (typeof tools)[number][0] | 'settings';

export function AssistantContent({
  playerId,
  onClose,
  question = '',
  formulaId,
  context = '',
  settings = false,
}: Props) {
  const connection = useSyncExternalStore(subscribeConnection, getConnection, () => null);
  const [tab, setTab] = useState<Tab>(settings ? 'settings' : connection ? 'chat' : 'guide');
  const [formula, setFormula] = useState<FormulaItem | undefined>(() =>
    formulaId ? findGuideFormula(formulaId) : undefined,
  );
  const [mode, setMode] = useState(() => inferMode(question));
  const [text, setText] = useState(question.slice(0, 2000) || (formulaId ? prompts.explain : ''));
  const [extra, setExtra] = useState(context);
  const [photo, setPhoto] = useState('');
  function choose(next?: FormulaItem) {
    setFormula(next);
    const returnToPlan = !next && inferMode(question) === 'plan';
    setMode(returnToPlan ? 'plan' : 'explain');
    setText(returnToPlan ? question.slice(0, 2000) : next ? prompts.explain : '');
    setExtra(returnToPlan ? context : '');
    setPhoto('');
  }
  function discuss(nextMode: Mode, prompt: string) {
    setMode(nextMode);
    if (prompt) setText(prompt);
    setTab(connection ? 'chat' : 'settings');
  }
  const showSettings = tab === 'settings' || (tab === 'chat' && !connection);
  return (
    <>
      <div className="tutor-top">
        <header>
          <MessageCircleQuestion size={21} className="text-mark" />
          <h2 className="ui-heading grow text-lg">Помічник</h2>
          <button
            type="button"
            title="Налаштування ШІ"
            aria-label="Налаштування ШІ"
            aria-pressed={showSettings}
            className="ui-icon-btn"
            onClick={() => setTab(showSettings ? (connection ? 'chat' : 'guide') : 'settings')}
          >
            <Settings2 size={17} />
          </button>
          <button
            type="button"
            className="ui-icon-btn"
            aria-label="Закрити помічника"
            onClick={onClose}
          >
            <X size={17} />
          </button>
        </header>
        <div
          className="tutor-tabs ui-segment-track"
          role="group"
          aria-label="Інструменти помічника"
        >
          {tools.map(([id, label, Icon]) => (
            <button
              key={id}
              className="ui-choice"
              aria-label={label}
              aria-pressed={tab === id || (id === 'chat' && showSettings)}
              onClick={() => setTab(id === 'chat' && !connection ? 'settings' : id)}
            >
              <Icon size={16} />
              {id === 'chat' ? (
                <>
                  <span className="tutor-wide">{label}</span>
                  <span className="tutor-narrow">ШІ</span>
                </>
              ) : (
                label
              )}
            </button>
          ))}
        </div>
      </div>
      <div className="tutor-body" hidden={tab !== 'guide'}>
        <Guide
          playerId={playerId}
          formula={formula}
          choose={choose}
          mode={mode}
          context={extra}
          connected={Boolean(connection)}
          discuss={discuss}
        />
      </div>
      <div className="tutor-body" hidden={tab !== 'verify'}>
        <StepChecker
          discuss={(prompt) => {
            choose();
            discuss('check', prompt);
          }}
        />
      </div>
      <div className="tutor-body" hidden={tab !== 'write'}>
        <Scratchpad
          replacing={Boolean(photo)}
          attach={(jpeg) => {
            setPhoto(jpeg);
            if (!text.trim() || Object.values(prompts).includes(text)) {
              setMode('check');
              setText(prompts.check);
            }
            setTab(connection ? 'chat' : 'settings');
          }}
        />
      </div>
      {showSettings && (
        <div className="tutor-body">
          {photo && (
            <p className="ui-label mb-3">
              Знімок готовий до перевірки. Підключіть модель і перегляньте запит перед надсиланням.
            </p>
          )}
          <Settings
            connection={connection}
            update={(value) => {
              if (!value) setPhoto('');
              setTab('settings');
            }}
            finish={() => setTab('chat')}
          />
        </div>
      )}
      {connection && (
        <div className="tutor-body" hidden={tab !== 'chat'}>
          <Chat
            connection={connection}
            key={[connection.expires, formula?.id, extra].join('/')}
            mode={mode}
            setMode={setMode}
            text={text}
            setText={setText}
            photo={photo}
            setPhoto={setPhoto}
            onWrite={() => setTab('write')}
            title={formula?.title}
            context={tutorContext(formula, extra)}
            settings={() => setTab('settings')}
          />
        </div>
      )}
    </>
  );
}
