import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { PenLine, ImagePlus, LoaderCircle, Send, Settings2, Square, Trash2, X } from 'lucide-react';
import {
  actions,
  askTutor,
  preparePhoto,
  providers,
  type Connection,
  type Exchange,
  type Mode,
} from '../../services/tutor';
import { TutorText } from './TutorText';

interface Props {
  connection: Connection;
  mode: Mode;
  setMode: (value: Mode) => void;
  text: string;
  setText: Dispatch<SetStateAction<string>>;
  photo: string;
  setPhoto: Dispatch<SetStateAction<string>>;
  onWrite: () => void;
  context: string;
  title?: string;
  settings: () => void;
}

export const prompts: Record<Mode, string> = {
  explain: 'Поясни, як працює ця формула й коли її застосувати. Покажи короткий приклад.',
  memory: 'Як запам’ятати це правило та самостійно його відновити?',
  mistake: 'Допоможи знайти помилку. Поясни, як перевірити цей крок.',
  practice: 'Дай схожу вправу без відповіді та перевір мою спробу.',
  plan: 'Склади план підготовки на тиждень. Можу займатися 20 хвилин на день.',
  check: 'Перевір моє розв’язання. Де перший хибний крок?',
  socratic: 'Допоможи навідними запитаннями. Давай лише одну підказку за раз.',
};

const hints: Record<Mode, string> = {
  explain: 'Що саме незрозуміло? Наприклад, звідки взявся мінус у cos(2x)?',
  memory: 'Яку формулу хочете запам’ятати?',
  mistake: 'Запишіть умову й свій варіант відповіді…',
  practice: 'Назвіть тему й рівень складності вправи…',
  plan: 'Які теми, термін і скільки часу на день?',
  check: 'Вставте кроки розв’язання або додайте фото…',
  socratic: 'На якому кроці ви зупинилися?',
};

export function Chat({
  connection,
  mode,
  setMode,
  context,
  text,
  setText,
  photo,
  setPhoto,
  onWrite,
  title,
  settings,
}: Props) {
  const [history, setHistory] = useState<Exchange[]>([]);
  const [include, setInclude] = useState(true);
  const [waiting, setWaiting] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef<AbortController | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    const panel = log.current;
    if (!panel || !panel.getClientRects().length || (!history.length && !waiting)) return;
    const latest = panel.lastElementChild;
    if (waiting || !latest) panel.scrollTop = panel.scrollHeight;
    else {
      panel.scrollTop += latest.getBoundingClientRect().top - panel.getBoundingClientRect().top;
      panel.scrollIntoView({ block: 'nearest' });
    }
  }, [history, waiting]);

  async function submit() {
    if (waiting || reading || (!text.trim() && !photo)) return;
    const prompt = text.trim() || prompts.check;
    const controller = new AbortController();
    pending.current = controller;
    setWaiting(true);
    setError('');
    try {
      const reply = await askTutor(
        {
          question: prompt,
          mode,
          context: include ? context : '',
          history,
          photo: photo || undefined,
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setHistory((list) => [
        ...list.slice(-19),
        { question: prompt, reply, withPhoto: Boolean(photo) },
      ]);
      setText((current) => (current === text ? '' : current));
      setPhoto((current) => (current === photo ? '' : current));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setWaiting(false);
    }
  }

  return (
    <section className="tutor-chat">
      <div className="flex gap-2 items-center justify-between flex-wrap">
        <button className="ui-link min-w-0" onClick={settings} disabled={waiting}>
          <Settings2 size={16} className="shrink-0" />
          <span className="truncate">
            {providers[connection.provider]} · {connection.model}
          </span>
        </button>
        {history.length > 0 && (
          <button
            className="ui-link"
            onClick={() => {
              setHistory([]);
              setError('');
            }}
            disabled={waiting}
          >
            <Trash2 size={15} />
            Очистити
          </button>
        )}
      </div>
      {context && (
        <details className="tutor-context">
          <summary>
            До запиту {include ? 'додано' : 'не додано'} · {title || 'Навчальні дані'}
          </summary>
          <div className="tutor-message">{context}</div>
          <label className="flex gap-2 items-center">
            <input
              type="checkbox"
              checked={include}
              disabled={waiting}
              onChange={(e) => setInclude(e.target.checked)}
            />
            Додавати до наступних запитань
          </label>
        </details>
      )}
      <div
        ref={log}
        className="tutor-log"
        role="log"
        aria-label="Діалог з репетитором"
        aria-live="polite"
      >
        {history.length === 0 && !waiting && (
          <div className="tutor-panel">
            <h3 className="ui-heading mb-1">Запитайте про складний крок</h3>
            <p className="text-ink-2">
              Виберіть «Лише підказки», щоб розібратися самостійно. Для перевірки зошита додайте
              фото без імен і персональних даних.
            </p>
          </div>
        )}
        {history.map((turn, i) => (
          <article key={i}>
            <div className="tutor-question">
              {turn.withPhoto && <span className="ui-label block">Зображення розв’язання</span>}
              {turn.question}
            </div>
            <TutorText text={turn.reply} />
          </article>
        ))}
        {waiting && (
          <>
            <div className="tutor-question">{text || prompts.check}</div>
            <p className="flex items-center gap-2 text-ink-2">
              <LoaderCircle className="animate-spin" size={16} />
              Формуємо відповідь…
            </p>
          </>
        )}
      </div>
      <form
        className="tutor-compose"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label className="tutor-label">
          Спосіб допомоги
          <select
            className="ui-input"
            value={mode}
            disabled={waiting}
            onChange={(e) => {
              const value = e.target.value as Mode;
              if (!text || text === prompts[mode]) setText(context ? prompts[value] : '');
              setMode(value);
            }}
          >
            {Object.entries(actions).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {photo && (
          <div className="flex items-center gap-2">
            <img
              className="tutor-photo"
              alt="Зображення для перевірки"
              src={'data:image/jpeg;base64,' + photo}
            />
            <span className="ui-label grow">Копія лише для цього запиту</span>
            <button
              className="ui-icon-btn"
              disabled={waiting}
              type="button"
              aria-label="Вилучити вкладення"
              onClick={() => setPhoto('')}
            >
              <X size={16} />
            </button>
          </div>
        )}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={waiting}
          className="ui-input"
          rows={3}
          placeholder={history.length ? 'Уточніть запитання…' : hints[mode]}
          aria-label="Запитання репетитору"
          maxLength={2000}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              void submit();
            }
          }}
        />
        {error && (
          <p role="alert" className="ui-alert p-2">
            {error}
          </p>
        )}
        <div className="flex justify-between items-center gap-2 flex-wrap">
          <input
            hidden
            ref={file}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={async (e) => {
              const item = e.target.files?.[0];
              e.target.value = '';
              if (!item) return;
              setReading(true);
              setError('');
              try {
                const jpeg = await preparePhoto(item);
                setPhoto(jpeg);
                if (!text.trim() || text === prompts[mode]) {
                  setMode('check');
                  setText(prompts.check);
                }
              } catch (failure) {
                setError((failure as Error).message);
              } finally {
                setReading(false);
              }
            }}
          />
          <button
            type="button"
            className="ui-link"
            disabled={waiting || reading}
            onClick={() => file.current?.click()}
          >
            <ImagePlus size={17} />
            {reading ? 'Обробка…' : photo ? 'Змінити фото' : 'Додати фото'}
          </button>
          <button type="button" className="ui-link" disabled={waiting || reading} onClick={onWrite}>
            <PenLine size={16} />
            Чернетка
          </button>
          {waiting ? (
            <button
              type="button"
              className="ui-btn ui-btn-secondary"
              onClick={() => pending.current?.abort()}
            >
              <Square size={13} />
              Зупинити
            </button>
          ) : (
            <button
              type="submit"
              className="ui-btn ui-btn-gold"
              disabled={reading || (!text.trim() && !photo)}
            >
              <Send size={16} />
              Надіслати
            </button>
          )}
        </div>
        <p className="ui-label">
          До {providers[connection.provider]}
          {connection.transport === 'companion'
            ? ' через локальну програму'
            : connection.transport === 'school'
              ? ' на сервері сайту'
              : ''}{' '}
          надсилаються запитання, додані дані й до 4 останніх пар реплік. Перевіряйте відповіді ШІ.
        </p>
      </form>
    </section>
  );
}
