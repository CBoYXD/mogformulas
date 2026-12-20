import { useEffect, useRef, useState } from 'react';
import {
  Check,
  CircleAlert,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  Unplug,
} from 'lucide-react';
import {
  COMPANION,
  availability,
  clearAssistantSession,
  configure,
  connect,
  pairCompanion,
  providers,
  styles,
  type Availability,
  type Connection,
  type Provider,
  type Style,
} from '../../services/tutor';

interface Props {
  connection: Connection | null;
  update: (connection: Connection | null) => void;
  finish: () => void;
}

function Connected({ connection, update, finish }: Props & { connection: Connection }) {
  const [model, setModel] = useState(connection.model);
  const [style, setStyle] = useState(connection.style);
  const [error, setError] = useState('');
  return (
    <form
      className="tutor-stack"
      onSubmit={(event) => {
        event.preventDefault();
        try {
          update(configure(model, style));
          finish();
        } catch (e) {
          setError((e as Error).message);
        }
      }}
    >
      <div className="tutor-panel flex items-center gap-3">
        <Check className="text-good shrink-0" size={20} />
        <div>
          <h3 className="ui-heading">{providers[connection.provider]} підключено</h3>
          {connection.transport !== 'personal' && (
            <p className="text-ink-2">
              {connection.transport === 'school'
                ? 'Через сервер сайту'
                : 'Через програму на цьому пристрої'}
            </p>
          )}
          <p className="ui-label mt-1">
            До{' '}
            {new Date(connection.expires).toLocaleTimeString('uk-UA', {
              hour: '2-digit',
              minute: '2-digit',
            })}{' '}
            або перезавантаження сторінки
          </p>
        </div>
      </div>
      <label className="tutor-label">
        Модель
        <select className="ui-input" value={model} onChange={(e) => setModel(e.target.value)}>
          {connection.models.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>
      <label className="tutor-label">
        Стиль пояснення
        <select
          className="ui-input"
          value={style}
          onChange={(e) => setStyle(e.target.value as Style)}
        >
          {Object.entries(styles).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <p className="ui-label">
        Виберіть модель, яка працює з текстом. Для перевірки фото потрібна підтримка зображень.
        Перевірка підключення лише завантажила список доступних моделей.
      </p>
      {error && (
        <p role="alert" className="ui-alert p-3">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="ui-btn ui-btn-primary">
          Застосувати й перейти до чату
        </button>
        <button
          type="button"
          className="ui-btn ui-btn-secondary"
          onClick={() => {
            clearAssistantSession();
            update(null);
          }}
        >
          <Unplug size={16} />
          Від’єднати
        </button>
      </div>
    </form>
  );
}

function SharedSettings({ school, update }: Pick<Props, 'update'> & Pick<Availability, 'school'>) {
  const [busy, setBusy] = useState<'school' | 'companion' | null>(null);
  const [error, setError] = useState('');
  const pending = useRef<AbortController | null>(null);
  const code = useRef<HTMLInputElement>(null);
  useEffect(() => () => pending.current?.abort(), []);
  async function start(kind: 'school' | 'companion') {
    if (busy) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(kind);
    setError('');
    try {
      const connection =
        kind === 'school'
          ? await connect('ollama', '', controller.signal, 'school')
          : await pairCompanion(code.current?.value ?? '', controller.signal);
      if (!controller.signal.aborted) update(connection);
    } catch (failure) {
      if (!controller.signal.aborted) setError((failure as Error).message);
    } finally {
      if (!controller.signal.aborted) setBusy(null);
    }
  }
  return (
    <div className="tutor-stack">
      {school !== undefined && (
        <div className="tutor-panel tutor-stack">
          <div>
            <h3 className="ui-heading">Ollama на сервері сайту</h3>
            <p className="text-ink-2 mt-1">
              {school
                ? 'Ключ не потрібен. Після надсилання сервер опрацює ваше запитання й вибрані вкладення.'
                : 'Увійдіть у свій обліковий запис, щоб користуватися моделлю сайту без власного ключа.'}
            </p>
          </div>
          {school && (
            <button
              type="button"
              className="ui-btn ui-btn-primary"
              onClick={() => void start('school')}
              disabled={Boolean(busy)}
            >
              {busy === 'school' && <LoaderCircle size={17} className="animate-spin" />}
              Підключити Ollama
            </button>
          )}
        </div>
      )}
      <div className="tutor-panel tutor-stack">
        <div>
          <h3 className="ui-heading">Власний ключ або модель</h3>
          <p className="text-ink-2 mt-1">
            Підключіть OpenAI, Claude, Gemini або Ollama через локальну програму на цьому ж
            комп’ютері. Ключ API вводьте лише в ній. Тут потрібен тільки одноразовий код.
          </p>
        </div>
        <details className="tutor-context">
          <summary>Як отримати код</summary>
          <div className="tutor-stack mt-3">
            <p>1. Встановіть uv. У папці api вашої копії mogformulas виконайте цю команду.</p>
            <code className="tutor-command">
              uv run --frozen python -m src.api.companion --origin {window.location.origin}
            </code>
            <p>
              2. Відкрийте локальну сторінку, перевірте адресу дозволеного сайту й виберіть
              провайдера. Врахуйте умови й вартість API.
            </p>
            <button
              className="ui-btn ui-btn-secondary"
              type="button"
              onClick={() => window.open(COMPANION, '_blank', 'noopener,noreferrer')}
            >
              <ExternalLink size={16} /> Відкрити на пристрої
            </button>
            <p>
              3. Скопіюйте код сюди протягом трьох хвилин. Браузер може попросити дозволу на доступ
              до локальної мережі.
            </p>
          </div>
        </details>
        <form
          className="tutor-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void start('companion');
          }}
        >
          <label className="tutor-label">
            Одноразовий код
            <input
              ref={code}
              type="text"
              className="ui-input"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              maxLength={20}
              disabled={Boolean(busy)}
              placeholder="mog-…"
            />
          </label>
          <button
            className={school ? 'ui-btn ui-btn-secondary' : 'ui-btn ui-btn-primary'}
            disabled={Boolean(busy)}
            type="submit"
          >
            {busy === 'companion' && <LoaderCircle size={17} className="animate-spin" />}
            Підключити за кодом
          </button>
        </form>
      </div>
      {error && (
        <p role="alert" className="ui-alert p-3">
          {error}
        </p>
      )}
      {busy && (
        <button
          className="ui-link"
          onClick={() => {
            pending.current?.abort();
            setBusy(null);
          }}
        >
          Скасувати підключення
        </button>
      )}
      <p className="ui-label">Довідка, перевірка й чернетка працюють без підключення.</p>
    </div>
  );
}

export function Settings(props: Props) {
  const [provider, setProvider] = useState<Provider>('openai');
  const [status, setStatus] = useState<'loading' | 'offline' | Availability>('loading');
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const key = useRef<HTMLInputElement>(null);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    if (props.connection || status !== 'loading') return;
    const controller = new AbortController();
    void availability(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setStatus(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('offline');
      });
    return () => {
      controller.abort();
    };
  }, [status, props.connection]);
  if (props.connection) return <Connected {...props} connection={props.connection} />;
  if (typeof status === 'object' && status.personal !== true)
    return <SharedSettings update={props.update} school={status.school} />;
  const local = provider === 'ollama';
  return (
    <form
      className="tutor-stack"
      onSubmit={async (event) => {
        event.preventDefault();
        if (typeof status !== 'object' || !status.personal || busy) return;
        const controller = new AbortController();
        pending.current = controller;
        setBusy(true);
        setError('');
        setShown(false);
        try {
          const promise = connect(provider, key.current?.value ?? '', controller.signal);
          if (key.current) key.current.value = '';
          const connection = await promise;
          if (!controller.signal.aborted) props.update(connection);
        } catch (e) {
          if (!controller.signal.aborted) setError((e as Error).message);
        } finally {
          if (!controller.signal.aborted) setBusy(false);
        }
      }}
    >
      <div>
        <h3 className="ui-heading text-lg">Підключіть ШІ-репетитора</h3>
        <p className="ui-intro mt-1">
          Розберіть помилку, попросіть підказку без готової відповіді або покажіть розв’язання на
          фото.
        </p>
      </div>
      {status === 'loading' && (
        <p role="status" className="ui-label">
          Перевіряємо доступність…
        </p>
      )}
      {status === 'offline' && (
        <div className="tutor-panel tutor-stack">
          <p className="flex items-start gap-2">
            <CircleAlert size={18} className="text-mark shrink-0 mt-0.5" />
            Сервер помічника недоступний. Запустіть API або перевірте з’єднання.
          </p>
          <p className="text-ink-2">Довідка й перевірка виразів працюють тут без підключення.</p>
          <button
            type="button"
            className="ui-btn ui-btn-secondary"
            onClick={() => setStatus('loading')}
          >
            Спробувати ще раз
          </button>
        </div>
      )}
      {typeof status === 'object' && status.personal && (
        <>
          <label className="tutor-label">
            Провайдер
            <select
              className="ui-input"
              value={provider}
              disabled={busy}
              onChange={(e) => {
                setProvider(e.target.value as Provider);
                setShown(false);
                setError('');
              }}
            >
              {Object.entries(providers).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                  {id === 'ollama' ? ' · локально' : ''}
                </option>
              ))}
            </select>
          </label>
          {!local ? (
            <div>
              <label className="tutor-label" htmlFor="tutor-key">
                Ключ API {providers[provider]}
              </label>
              <div className="relative mt-1.5">
                <input
                  ref={key}
                  key={provider}
                  id="tutor-key"
                  type={shown ? 'text' : 'password'}
                  required
                  disabled={busy}
                  spellCheck={false}
                  autoCapitalize="none"
                  autoCorrect="off"
                  autoComplete="off"
                  minLength={8}
                  maxLength={512}
                  className="ui-input !pr-12"
                  placeholder="Вставте ключ"
                />
                <button
                  type="button"
                  className="ui-icon-btn absolute right-0.5 top-0.5 !border-0 !bg-transparent"
                  aria-label={shown ? 'Приховати ключ' : 'Показати ключ'}
                  onClick={() => setShown((v) => !v)}
                >
                  {shown ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              <p className="ui-label mt-2">
                Використовуйте лише власний сервер і ключ. Запити до API можуть оплачуватися окремо
                від підписки на чат.
              </p>
            </div>
          ) : (
            <p className="ui-label">
              Запустіть Ollama на сервері й завантажте локальну модель. Ключ не потрібен.
            </p>
          )}
          <div className="tutor-panel flex items-start gap-3">
            <KeyRound size={17} className="text-mark shrink-0 mt-0.5" />
            <p>
              {local ? 'Підключення' : 'Ключ'} зберігається в пам’яті сервера до 30 хвилин. Під час
              перевірки завантажиться список моделей. Навчальні дані надійдуть у модель лише коли ви
              надішлете запитання.
            </p>
          </div>
          {error && (
            <p role="alert" className="ui-alert p-3">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy} className="ui-btn ui-btn-primary">
            {busy && <LoaderCircle className="animate-spin" size={17} />}
            {busy ? 'Перевірка…' : 'Перевірити підключення'}
          </button>
          {busy && (
            <button
              type="button"
              className="ui-link"
              onClick={() => {
                pending.current?.abort();
                setBusy(false);
              }}
            >
              Скасувати підключення
            </button>
          )}
        </>
      )}
    </form>
  );
}
