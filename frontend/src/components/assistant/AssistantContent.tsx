import { useSyncExternalStore, useState } from 'react';
import {
  Calculator,
  MessageCircleQuestion,
  MessageSquareText,
  Settings2,
  X,
} from 'lucide-react';
import type { FormulaItem } from '../../types/curriculum';
import { getConnection, subscribeConnection, type Mode } from '../../services/tutor';
import { findGuideFormula, inferMode, tutorContext } from '../../engine/assistant/studySupport';
import { StepChecker } from './StepChecker';
import { Chat, prompts } from './Chat';
import { Settings } from './Settings';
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
  ['verify', 'Перевірка', Calculator],
  ['chat', 'ШІ-репетитор', MessageSquareText],
] as const;
type Tab = (typeof tools)[number][0] | 'settings';

export function AssistantContent({
  onClose,
  question = '',
  formulaId,
  context = '',
  settings = false,
}: Props) {
  const connection = useSyncExternalStore(subscribeConnection, getConnection, () => null);
  const [tab, setTab] = useState<Tab>(settings ? 'settings' : connection ? 'chat' : 'verify');
  const [formula, setFormula] = useState<FormulaItem | undefined>(() =>
    formulaId ? findGuideFormula(formulaId) : undefined,
  );
  const [mode, setMode] = useState(() => inferMode(question));
  const [text, setText] = useState(question.slice(0, 2000) || (formulaId ? prompts.explain : ''));
  const [extra, setExtra] = useState(context);
  const [photo, setPhoto] = useState('');

  function discuss(nextMode: Mode, prompt: string) {
    setFormula(undefined);
    setExtra('');
    setPhoto('');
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
          {connection && (
            <button
              type="button"
              title="Налаштування ШІ"
              aria-label="Налаштування ШІ"
              aria-pressed={showSettings}
              className="ui-icon-btn"
              onClick={() => setTab(showSettings ? 'chat' : 'settings')}
            >
              <Settings2 size={17} />
            </button>
          )}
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
              type="button"
              className="ui-choice"
              aria-label={label}
              aria-pressed={tab === id || (id === 'chat' && showSettings)}
              onClick={() => setTab(id === 'chat' && !connection ? 'settings' : id)}
            >
              <Icon size={16} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="tutor-body" hidden={tab !== 'verify'}>
        <StepChecker
          discuss={(prompt) => {
            discuss('check', prompt);
          }}
        />
      </div>
      {showSettings && (
        <div className="tutor-body">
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
            title={formula?.title}
            context={tutorContext(formula, extra)}
            settings={() => setTab('settings')}
          />
        </div>
      )}
    </>
  );
}
