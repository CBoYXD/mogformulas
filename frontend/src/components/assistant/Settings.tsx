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
  removeKey,
  resumeTutor,
  providers,
  styles,
  type Availability,
  type Connection,
  type Provider,
  type TutorDraft,
} from '../../services/tutor';
import { TutorOrbit } from './TutorOrbit';

const keyPages: Record<Provider, string> = {
  openrouter: 'https://openrouter.ai/settings/keys',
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
          <p className="ui-label">Особистий ключ в акаунті</p>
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
        . Вимкнення очистить розмову й чернетку. Ключ залишиться в акаунті. Щоб замінити чи видалити
        його, натисніть «Вимкнути».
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
  preferred,
  expired,
  onSignIn,
  uid,
  connected,
}: {
  draft: TutorDraft;
  preferred?: Provider;
  expired: boolean;
  uid?: string;
  onSignIn?: () => void;
  connected: (provider: Provider) => void;
}) {
  const [access, setAccess] = useState<Availability>();
  const [offline, setOffline] = useState('');
  const [provider, setProvider] = useState<Provider>('openrouter');
  const [key, setKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState<'save' | 'resume' | 'delete'>();
  const [error, setError] = useState('');
  const pending = useRef<AbortController | null>(null);
  const field = useId();

  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    if (access || offline) return;
    const ctrl = new AbortController();
    availability(ctrl.signal, uid)
      .then((result) => {
        if (!ctrl.signal.aborted) {
          setAccess(result);
          if (result.saved.length)
            setProvider(
              preferred && result.saved.includes(preferred) ? preferred : result.saved[0],
            );
        }
      })
      .catch((e: Error) => {
        if (!ctrl.signal.aborted) setOffline(e.message);
      });
    return () => ctrl.abort();
  }, [access, offline, uid, preferred]);

  async function start(action: 'save' | 'resume' | 'delete') {
    if (pending.current || !uid) return;
    const ctrl = new AbortController();
    pending.current = ctrl;
    setBusy(action);
    setError('');
    try {
      if (action === 'delete') {
        await removeKey(provider, ctrl.signal, uid);
        setAccess(undefined);
        setConfirm(false);
        return;
      }
      if (action === 'resume') await resumeTutor(provider, ctrl.signal, uid);
      else await connect(provider, key, ctrl.signal, uid);
      setKey('');
      setShowKey(false);
      connected(provider);
    } catch (e) {
      if (!ctrl.signal.aborted) setError((e as Error).message);
    } finally {
      if (pending.current === ctrl) {
        setBusy(undefined);
        pending.current = null;
      }
    }
  }
  const saved = access?.saved.includes(provider);
  const disabled = access && !access.personal;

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
      {access && !uid && onSignIn && !disabled && (
        <div className="tutor-stack">
          <p>
            Увійдіть, щоб підключити власний API-ключ. Потім зможете користуватися ним і на іншому
            пристрої.
          </p>
          <button type="button" className="ui-btn ui-btn-gold" onClick={onSignIn}>
            <LogIn size={18} /> Увійти в акаунт
          </button>
        </div>
      )}
      {access && uid && (!disabled || access.saved.length > 0) && (
        <>
          <Choices
            label="Сервіс ШІ"
            options={providers}
            value={provider}
            disabled={!!busy}
            select={(next) => {
              if (provider === next) return;
              setProvider(next);
              setEditing(false);
              setConfirm(false);
              setKey('');
              setShowKey(false);
              setError('');
            }}
          />
          {saved && !editing ? (
            <div className="tutor-stack">
              <p className="text-sm">Ключ {providers[provider]} збережено в акаунті.</p>
              {confirm ? (
                <>
                  <p role="alert">
                    Видалити ключ {providers[provider]} з акаунта? Чати з цим ключем закриються на
                    всіх пристроях. Сам ключ у сервісі залишиться дійсним.
                  </p>
                  <button
                    type="button"
                    className="ui-btn ui-btn-secondary"
                    disabled={!!busy}
                    onClick={() => void start('delete')}
                  >
                    Так, видалити
                  </button>
                  <button
                    type="button"
                    className="ui-link"
                    disabled={!!busy}
                    onClick={() => setConfirm(false)}
                  >
                    Скасувати
                  </button>
                </>
              ) : (
                <>
                  {!disabled && (
                    <button
                      type="button"
                      className="ui-btn ui-btn-gold"
                      disabled={!!busy}
                      onClick={() => void start('resume')}
                    >
                      <Sparkles size={17} />
                      {busy ? 'Підключаємо…' : 'Почати чат'}
                    </button>
                  )}
                  <div className="flex justify-between gap-3 flex-wrap">
                    {!disabled && (
                      <button
                        type="button"
                        className="ui-link"
                        disabled={!!busy}
                        onClick={() => {
                          setEditing(true);
                          setError('');
                        }}
                      >
                        Замінити ключ
                      </button>
                    )}
                    <button
                      type="button"
                      className="ui-link"
                      disabled={!!busy}
                      onClick={() => {
                        setConfirm(true);
                        setError('');
                      }}
                    >
                      Видалити ключ
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            !disabled && (
              <form
                className="tutor-stack"
                autoComplete="off"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (key.trim().length >= 8) void start('save');
                }}
              >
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
                  Після перевірки сервер збереже ключ у зашифрованому вигляді у вашому акаунті.
                  {provider !== 'openrouter' && ' Запити можуть бути платними.'}
                  {provider === 'gemini' && ' Перевірте вікові обмеження та умови Gemini API.'}
                </p>
                <button
                  type="submit"
                  className="ui-btn ui-btn-gold"
                  disabled={!!busy || key.trim().length < 8}
                >
                  {busy ? (
                    <LoaderCircle size={17} className="animate-spin" />
                  ) : (
                    <Sparkles size={17} />
                  )}
                  {busy
                    ? 'Перевіряємо…'
                    : saved
                      ? 'Замінити й підключити'
                      : 'Зберегти й підключити'}
                </button>
                {saved && (
                  <button
                    type="button"
                    className="ui-link"
                    disabled={!!busy}
                    onClick={() => {
                      setEditing(false);
                      setKey('');
                      setShowKey(false);
                      setError('');
                    }}
                  >
                    Скасувати
                  </button>
                )}
              </form>
            )
          )}
        </>
      )}
      {error && <Warning message={error} />}
      {(!uid || provider === 'openrouter') && (
        <details className="tutor-guide">
          <summary>Як отримати безкоштовний ключ OpenRouter (18+)</summary>
          <ol>
            <li>
              Увійдіть в{' '}
              <a href={keyPages.openrouter} target="_blank" rel="noreferrer">
                OpenRouter → Keys
              </a>
              .{' '}
              <a href="https://openrouter.ai/terms" target="_blank" rel="noreferrer">
                Умови сервісу
              </a>{' '}
              передбачають вік від 18 років.
            </li>
            <li>
              Натисніть <strong>Create Key</strong>, дайте ключу назву mogformulas і скопіюйте його
              одразу. Поповнювати баланс для безкоштовних моделей не потрібно.
            </li>
            <li>
              Увійдіть в акаунт mogformulas, виберіть OpenRouter, вставте ключ у поле API-ключа й
              натисніть «Зберегти й підключити». Не вставляйте ключ у чат.
            </li>
          </ol>
          <p>
            Ми використовуємо лише <strong>openrouter/free</strong>. Сервіс сам вибирає безкоштовну
            модель, тож відповіді можуть різнитися. Для моделей із позначкою :free орієнтир без
            поповнення — до 50 запитів на добу й до 20 за хвилину. Доступність змінюється.{' '}
            <a
              href="https://openrouter.ai/collections/free-models/"
              target="_blank"
              rel="noreferrer"
            >
              Перевірити ліміти
            </a>
            .
          </p>
          <p>
            Текст і фото отримає також постачальник вибраної моделі. Приберіть особисті дані. Уроки
            й перевірка кроків працюють без ключа.
          </p>
        </details>
      )}
      {(disabled || offline) && (
        <div className="tutor-stack">
          <p className="text-sm text-ink-2" role="alert">
            {offline || 'На сервері ще не налаштовано шифрування ключів. Уроки доступні без ШІ.'}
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
