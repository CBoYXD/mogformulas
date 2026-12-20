import { useEffect, useRef, useState } from 'react';
import {
  Check,
  CircleAlert,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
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
        <Check size={19} className="shrink-0 text-good" />
        <div className="min-w-0 grow">
          <p className="font-semibold">
            {providers[connection.provider]}
            {connection.transport === 'server' ? ' · вбудований ключ' : ' · підключено'}
          </p>
          <p className="ui-label truncate">{model}</p>
        </div>
        <button
          type="button"
          className="ui-btn ui-btn-secondary shrink-0"
          onClick={() => {
            clearAssistantSession();
            update(null);
          }}
        >
          <Unplug size={15} />
          Вимкнути
        </button>
      </div>

      {connection.models.length > 1 && (
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold">Модель</span>
          <select
            className="ui-input"
            value={model}
            onChange={(event) => setModel(event.target.value)}
          >
            {connection.models.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="space-y-1.5">
        <span className="block text-sm font-semibold">Стиль пояснень</span>
        <div className="ui-segment-track">
          {(Object.entries(styles) as Array<[Style, string]>).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className="ui-choice"
              aria-pressed={style === id}
              onClick={() => setStyle(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p role="alert" className="ui-alert flex items-center gap-2 p-3 text-sm">
          <CircleAlert size={16} />
          {error}
        </p>
      )}
      <button type="submit" className="ui-btn ui-btn-gold w-full">
        До чату
      </button>
    </form>
  );
}

export function Settings({ connection, update, finish }: Props) {
  const [avail, setAvail] = useState<Availability | null>(null);
  const [provider, setProvider] = useState<Provider>('gemini');
  const [key, setKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    availability(ctrl.signal)
      .then((res) => setAvail(res))
      .catch(() => setAvail({ personal: false, server: false }));
    return () => {
      ctrl.abort();
      abortRef.current?.abort();
    };
  }, []);

  if (connection) {
    return <Connected connection={connection} update={update} finish={finish} />;
  }

  async function handleServerConnect() {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setBusy(true);
    setError('');
    try {
      update(await connectServer(ctrl.signal));
      finish();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handlePersonalConnect(event: React.FormEvent) {
    event.preventDefault();
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setBusy(true);
    setError('');
    try {
      update(await connect(provider, key, ctrl.signal));
      setKey('');
      finish();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!avail) {
    return (
      <div className="flex items-center gap-2 py-6 text-sm text-ink-2">
        <LoaderCircle size={16} className="animate-spin" />
        Перевіряємо доступність ШІ-репетитора…
      </div>
    );
  }

  return (
    <div className="tutor-stack">
      <div>
        <h3 className="ui-heading text-base">ШІ-репетитор</h3>
        <p className="mt-1 text-sm text-ink-2">
          Працює через хмарну модель (OpenAI, Claude або Gemini). Локальна перевірка виразів у
          вкладці «Перевірка» працює без ключа.
        </p>
      </div>

      {avail.server && (
        <div className="tutor-panel space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-good">
            <Sparkles size={16} />
            Серверний ШІ-репетитор готовий
          </div>
          <p className="text-sm text-ink-2">
            Ключ налаштований на сервері — натисніть кнопку, щоб почати чат.
          </p>
          <button
            type="button"
            disabled={busy}
            className="ui-btn ui-btn-gold w-full"
            onClick={() => void handleServerConnect()}
          >
            {busy ? <LoaderCircle size={16} className="animate-spin" /> : <Sparkles size={16} />}
            Увімкнути ШІ-репетитора
          </button>
        </div>
      )}

      {avail.personal && (
        <form className="tutor-panel tutor-stack" onSubmit={(e) => void handlePersonalConnect(e)}>
          <p className="flex items-center gap-2 text-sm font-semibold">
            <KeyRound size={16} className="text-mark" />
            Власний API-ключ (локальний / приватний режим)
          </p>
          <div className="ui-segment-track">
            {(Object.entries(providers) as Array<[Provider, string]>).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className="ui-choice"
                aria-pressed={provider === id}
                onClick={() => {
                  setProvider(id);
                  setError('');
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder={`API-ключ ${providers[provider]}`}
              autoComplete="off"
              required
              minLength={8}
              className="ui-input pr-11"
            />
            <button
              type="button"
              aria-label={showKey ? 'Сховати ключ' : 'Показати ключ'}
              className="ui-icon-btn absolute right-1.5 top-1/2 -translate-y-1/2 !border-transparent !bg-transparent"
              onClick={() => setShowKey((prev) => !prev)}
            >
              {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <p className="ui-label">
            Ключ тримається лише в оперативній пам’яті вкладки/сесії й не зберігається в браузері.
          </p>
          <button type="submit" disabled={busy || key.trim().length < 8} className="ui-btn ui-btn-gold w-full">
            {busy ? <LoaderCircle size={16} className="animate-spin" /> : 'Підключити'}
          </button>
        </form>
      )}

      {!avail.server && !avail.personal && (
        <div className="ui-notice p-4 text-sm text-ink-2">
          ШІ-репетитор на цьому сервері ще не налаштований. Для запуску задайте змінні середовища{' '}
          <code>MOG_TUTOR_PROVIDER</code>, <code>MOG_TUTOR_API_KEY</code> та{' '}
          <code>MOG_TUTOR_MODEL</code>.
        </div>
      )}

      {error && (
        <p role="alert" className="ui-alert flex items-center gap-2 p-3 text-sm">
          <CircleAlert size={16} className="shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
