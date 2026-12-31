import { useSyncExternalStore, useState, useId } from 'react';
import { ArrowLeft, MessageSquarePlus, Settings2, Sparkles, X } from 'lucide-react';
import {
  getConnection,
  getConversation,
  providers,
  subscribeConnection,
  type TutorDraft,
  type Provider,
} from '../../services/tutor';
import { findGuideFormula, inferMode, tutorContext } from '../../engine/assistant/studySupport';
import { Chat, prompts } from './Chat';
import { ConnectTutor, Settings } from './Settings';
import './assistant.css';
import './tutor.css';

interface Props {
  onClose: () => void;
  uid?: string;
  onSignIn?: () => void;
  question?: string;
  formulaId?: string;
  context?: string;
  settings?: boolean;
}

export function AssistantContent({
  onClose,
  onSignIn,
  uid,
  question = '',
  formulaId,
  context = '',
  settings = false,
}: Props) {
  const connection = useSyncExternalStore(subscribeConnection, getConnection, () => null);
  const [preferences, setPreferences] = useState(settings);
  const [waiting, setWaiting] = useState(false);
  const [preferred, setPreferred] = useState<Provider | undefined>(connection?.provider);
  const [wasConnected, setWasConnected] = useState(Boolean(connection));
  const formId = useId();
  const resume = !question && !formulaId && !context;
  const [draft, setDraft] = useState<TutorDraft>(() => {
    const previous = resume && getConversation();
    if (previous) return previous.draft;
    const formula = formulaId ? findGuideFormula(formulaId) : undefined;
    return {
      title: formula?.title,
      context: tutorContext(formula, context),
      text: question.slice(0, 2000) || (formula ? prompts.explain : ''),
      mode: inferMode(question),
    };
  });

  return (
    <>
      <header className="tutor-top">
        <Sparkles size={21} aria-hidden="true" />
        <h2 className="ui-heading text-lg">Помічник</h2>
        {connection && (
          <button
            type="button"
            title={preferences ? 'До чату' : 'Налаштування ШІ'}
            className="tutor-model"
            disabled={waiting}
            onClick={() => setPreferences(!preferences)}
          >
            {preferences ? (
              <>
                <ArrowLeft size={16} />
                <span>До чату</span>
              </>
            ) : (
              <>
                <Settings2 size={16} />
                <span className="sr-only">Налаштування ШІ</span>
                <span>{providers[connection.provider]}</span>
                <span className="truncate">{connection.model}</span>
              </>
            )}
          </button>
        )}
        {connection && !preferences && (
          <button
            type="reset"
            form={formId}
            className="ui-icon-btn"
            aria-label="Новий чат"
            title="Очистити розмову та почати новий чат"
            disabled={waiting}
          >
            <MessageSquarePlus size={17} />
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
      {!connection ? (
        <ConnectTutor
          key={uid}
          preferred={preferred}
          draft={draft}
          expired={wasConnected}
          uid={uid}
          onSignIn={onSignIn}
          connected={(provider) => {
            setPreferred(provider);
            setPreferences(false);
            setWaiting(false);
            setWasConnected(true);
          }}
        />
      ) : (
        <>
          {preferences && (
            <Settings
              connection={connection}
              finish={() => setPreferences(false)}
              disconnect={() => {
                setWasConnected(false);
                setDraft({ mode: 'explain', text: '', context: '' });
              }}
            />
          )}
          <Chat
            formId={formId}
            connection={connection}
            hidden={preferences}
            draft={draft}
            setDraft={setDraft}
            resume={resume}
            waiting={waiting}
            setWaiting={setWaiting}
          />
        </>
      )}
    </>
  );
}
