import { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  CircleAlert,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  LogIn,
  RefreshCw,
  Sparkles,
  Unplug,
} from 'lucide-react';
import {
  availability,
  clearAssistantSession,
  configure,
  connect,
  connectServer,
  providers,
  styles,
  type Availability,
  type Connection,
  type Provider,
  type TutorDraft,
} from '../../services/tutor';
import { TutorOrbit } from './TutorOrbit';

const keyPages: Record<Provider, string> = {
  openai: 'https://platform.openai.com/api-keys',
  claude: 'https://platform.claude.com/keys/api-keys',
  gemini: 'https://aistudio.google.com/apikey',
};

function Choices<T extends string>({
  label,
  options,
  value,
  select,
  disabled,
}: {
  label: string;
  options: Record<T, string>;
  value: T;
  select: (id: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="ui-segment-track" role="group" aria-label={label}>
      {(Object.keys(options) as T[]).map((id) => (
        <button
          key={id}
          type="button"
          className="ui-choice"
          aria-pressed={value === id}
          onClick={() => select(id)}
          disabled={disabled}
        >
          {options[id]}
        </button>
      ))}
    </div>
  );
}

function Warning({ message }: { message: string }) {
  return (
    <p role="alert" className="ui-alert flex items-center gap-2 p-3 text-sm">
      <CircleAlert size={16} className="shrink-0" />
      {message}
    </p>
  );
}

export function Settings({
  connection,
  finish,
  disconnect,
}: {
  connection: Connection;
  finish: () => void;
  disconnect: () => void;
}) {
  const [model, setModel] = useState(connection.model);
  const [style, setStyle] = useState(connection.style);
  const [error, setError] = useState('');
  return (
    <form
      className="tutor-body tutor-stack"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          configure(model, style);
          finish();
        } catch (failure) {
          setError((failure as Error).message);
        }
      }}
    >
      <div className="tutor-summary">
        <div>
          <h3 className="ui-heading">{providers[connection.provider]}</h3>
          <p className="ui-label">
            {connection.transport === 'server' ? 'Доступ через акаунт' : 'Власний API-ключ'}
          </p>
        </div>
        <button
          type="button"
          className="ui-btn ui-btn-secondary"
          onClick={() => {
            disconnect();
            clearAssistantSession();
          }}
        >
          <Unplug size={15} />
          Вимкнути
        </button>
      </div>
      <label className="tutor-label">
        Модель
        <select
          className="ui-input"
          value={model}
          disabled={connection.models.length === 1}
          onChange={(e) => setModel(e.target.value)}
        >
          {connection.models.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </label>
      <div className="tutor-label">
        Стиль пояснень
        <Choices label="Стиль пояснень" options={styles} value={style} select={setStyle} />
      </div>
      <p className="ui-label">
        Сеанс діє до{' '}
        {new Date(connection.expires).toLocaleTimeString('uk-UA', {
          hour: '2-digit',
          minute: '2-digit',
        })}
        . Вимкнення помічника також очистить розмову й чернетку.
      </p>
      {error && <Warning message={error} />}
      <button type="submit" className="ui-btn ui-btn-gold">
        <Check size={17} />
        Зберегти й повернутися
      </button>
    </form>
  );
}

export function ConnectTutor({
  draft,
  expired,
  onSignIn,
  connected,
}: {
  draft: TutorDraft;
  expired: boolean;
  onSignIn?: () => void;
  connected: () => void;
}) {
  const [access, setAccess] = useState<Availability>();
  const [offline, setOffline] = useState('');
  const [provider, setProvider] = useState<Provider>('gemini');
  const [key, setKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [personal, setPersonal] = useState(false);
  const [busy, setBusy] = useState<Connection['transport']>();
  const [error, setError] = useState('');
  const pending = useRef<AbortController | null>(null);
  const field = useId();

  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    if (access || offline) return;
    const ctrl = new AbortController();
    availability(ctrl.signal)
      .then((result) => {
        if (!ctrl.signal.aborted) setAccess(result);
      })
      .catch((e: Error) => {
        if (!ctrl.signal.aborted) setOffline(e.message);
      });
    return () => ctrl.abort();
  }, [access, offline]);

  async function start(transport: Connection['transport']) {
    if (pending.current) return;
    const ctrl = new AbortController();
    pending.current = ctrl;
    setBusy(transport);
    setError('');
    try {
      if (transport === 'server') await connectServer(ctrl.signal);
      else await connect(provider, key, ctrl.signal);
      connected();
    } catch (e) {
      if (!ctrl.signal.aborted) setError((e as Error).message);
    } finally {
      if (pending.current === ctrl) {
        setBusy(undefined);
        pending.current = null;
      }
    }
  }
  const showPersonal = Boolean(access?.personal && (!access.server || personal));
  const disabled = access && !access.personal && !access.server;

  return (
    <div className="tutor-body tutor-setup">
      <div className="tutor-intro">
        <div>
          <h3>{expired ? 'Сеанс завершився' : 'ШІ-репетитор'}</h3>
          <p>
            {expired
              ? 'Підключіться ще раз, щоб продовжити. Чернетка запитання залишилась у цьому вікні.'
              : 'Попросіть підказку, розберіть формулу крок за кроком або надішліть фото розв’язання.'}
          </p>
        </div>
        <TutorOrbit />
      </div>
      {(draft.title || draft.text) && (
        <div className="tutor-preview">
          <BookOpen size={17} />
          <div>
            <strong>{draft.title || 'Ваше запитання'}</strong>
            <p>{draft.text || 'Навчальні дані додано до чернетки.'}</p>
          </div>
        </div>
      )}
      {!access && !offline && (
        <p role="status" className="tutor-connecting">
          <LoaderCircle size={17} className="animate-spin" />
          Перевіряємо підключення…
        </p>
      )}
      {access?.server && !showPersonal && (
        <div className="tutor-stack">
          <p className="text-sm text-ink-2">
            {onSignIn
              ? 'Увійдіть в акаунт, щоб користуватися моделлю сайту.'
              : 'Для вашого акаунта доступна модель сайту. Власний ключ не потрібен.'}
          </p>
          <button
            type="button"
            className="ui-btn ui-btn-gold"
            disabled={!!busy}
            onClick={onSignIn ?? (() => void start('server'))}
          >
            {busy ? (
              <LoaderCircle size={17} className="animate-spin" />
            ) : onSignIn ? (
              <LogIn size={18} />
            ) : (
              <Sparkles size={18} />
            )}
            {onSignIn ? 'Увійти в акаунт' : 'Почати чат'}
          </button>
        </div>
      )}
      {showPersonal && (
        <form
          className="tutor-stack"
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            if (key.trim().length >= 8) void start('personal');
          }}
        >
          <Choices
            label="Сервіс ШІ"
            options={providers}
            value={provider}
            disabled={!!busy}
            select={(next) => {
              if (provider === next) return;
              setProvider(next);
              setKey('');
              setShowKey(false);
              setError('');
            }}
          />
          <div>
            <div className="tutor-key-heading">
              <label htmlFor={field}>API-ключ {providers[provider]}</label>
              <a href={keyPages[provider]} target="_blank" rel="noreferrer">
                Отримати ключ <ArrowUpRight size={14} />
              </a>
            </div>
            <div className="tutor-key">
              <KeyRound size={17} aria-hidden="true" />
              <input
                id={field}
                type={showKey ? 'text' : 'password'}
                value={key}
                onChange={(e) => {
                  setKey(e.target.value);
                  setError('');
                }}
                placeholder={'API-ключ ' + providers[provider]}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                autoCorrect="off"
                required
                minLength={8}
                maxLength={512}
                className="ui-input"
                disabled={!!busy}
              />
              <button
                type="button"
                aria-label={showKey ? 'Сховати ключ' : 'Показати ключ'}
                className="ui-icon-btn"
                onClick={() => setShowKey((prev) => !prev)}
              >
                {showKey ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>
          <p className="ui-label">
            Ключ потрібен для підключення до {providers[provider]}. Сервер тримає його в пам’яті до
            30 хвилин. Запити можуть бути платними.
          </p>
          <button
            type="submit"
            className="ui-btn ui-btn-gold"
            disabled={!!busy || key.trim().length < 8}
          >
            {busy ? <LoaderCircle size={17} className="animate-spin" /> : <Sparkles size={17} />}
            {busy ? 'Підключаємо…' : 'Підключити'}
          </button>
        </form>
      )}
      {error && <Warning message={error} />}
      {access?.personal && access.server && (
        <button
          type="button"
          className="ui-link self-center"
          disabled={!!busy}
          onClick={() => {
            setPersonal(!personal);
            setError('');
            setKey('');
            setShowKey(false);
          }}
        >
          {personal ? 'Скористатися моделлю сайту' : 'Використати власний API-ключ'}
        </button>
      )}
      {(disabled || offline) && (
        <div className="tutor-stack">
          <p className="text-sm text-ink-2" role="alert">
            {offline ||
              'На цьому сайті ще не підключено модель. Зверніться до адміністратора сайту.'}
          </p>
          <button
            className="ui-btn ui-btn-secondary"
            type="button"
            onClick={() => {
              setAccess(undefined);
              setOffline('');
            }}
          >
            <RefreshCw size={16} />
            Спробувати ще раз
          </button>
        </div>
      )}
    </div>
  );
}
