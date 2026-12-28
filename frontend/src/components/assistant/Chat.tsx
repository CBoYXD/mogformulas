import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import {
  ArrowUpRight,
  BookOpen,
  BookOpenCheck,
  Brain,
  ChevronDown,
  ImagePlus,
  Lightbulb,
  LoaderCircle,
  RefreshCw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import {
  actions,
  askTutor,
  getConversation,
  preparePhoto,
  providers,
  rememberConversation,
  type Connection,
  type Exchange,
  type Mode,
  type TutorDraft,
} from '../../services/tutor';
import { Question, Reply } from './Reply';
import { TutorText } from './TutorText';
import { TutorOrbit } from './TutorOrbit';
import './chat.css';

interface Props {
  formId: string;
  connection: Connection;
  hidden: boolean;
  draft: TutorDraft;
  setDraft: Dispatch<SetStateAction<TutorDraft>>;
  resume: boolean;
  waiting: boolean;
  setWaiting: (pending: boolean) => void;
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

const starters = [
  ['explain', 'Поясни на прикладі, як знайти похідну добутку.', BookOpenCheck],
  ['memory', 'Як запам’ятати формулу косинуса подвійного кута?', Brain],
  ['socratic', 'Дай підказку до рівняння 2x² − 7x + 3 = 0.', Lightbulb],
] as const;

export function Chat({
  formId,
  connection,
  hidden,
  draft,
  setDraft,
  resume,
  waiting,
  setWaiting,
}: Props) {
  const { mode, text, context, title, includeContext = true } = draft;
  const [history, setHistory] = useState<Exchange[]>(() =>
    resume ? (getConversation()?.history ?? []) : [],
  );
  const [photo, setPhoto] = useState('');
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<{ text: string; retry?: boolean }>();
  const [stopped, setStopped] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const lesson = useRef<HTMLDetailsElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const latest = history.at(-1);
  const busy = reading || waiting;
  const empty = !history.length && !waiting;

  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    rememberConversation(connection, { draft, history });
  }, [connection, draft, history]);

  useLayoutEffect(() => {
    const field = input.current;
    if (hidden || !field) return;
    field.style.height = '';
    if (!text || waiting) return;
    // A native dialog opens after its children's layout effects. Measure only once it is visible.
    const resize = () => {
      if (field.scrollHeight) field.style.height = field.scrollHeight + 'px';
    };
    if (field.clientWidth) resize();
    else {
      const frame = requestAnimationFrame(resize);
      return () => cancelAnimationFrame(frame);
    }
  }, [text, hidden, waiting]);

  useEffect(() => {
    if (!hidden && !busy && window.matchMedia('(pointer: fine)').matches)
      input.current?.focus({ preventScroll: true });
  }, [hidden, busy]);

  useEffect(() => {
    const panel = log.current;
    if (hidden || !panel || !panel.lastElementChild) return;
    const last = panel.lastElementChild;
    if (waiting) panel.scrollTop = panel.scrollHeight;
    else if (!latest) panel.scrollTop = 0;
    else {
      // With a long question keep the start of the answer on screen.
      const reply = last.querySelector('.tutor-reply');
      const anchor = reply && last.clientHeight > panel.clientHeight ? reply : last;
      panel.scrollTop +=
        anchor.getBoundingClientRect().top - panel.getBoundingClientRect().top - 12;
    }
  }, [latest, waiting, hidden]);

  function update(next: Partial<TutorDraft>) {
    setDraft((current) => ({ ...current, ...next }));
    setError(undefined);
    setStopped(false);
  }

  function startNew() {
    setHistory([]);
    setPhoto('');
    update({ context: '', text: '', mode: 'explain', title: undefined, includeContext: true });
    input.current?.focus();
  }

  async function attach(item: File) {
    if (busy) return;
    setReading(true);
    setError(undefined);
    try {
      setPhoto(await preparePhoto(item));
      if (!text.trim() || text === prompts[mode]) update({ mode: 'check', text: prompts.check });
    } catch (e) {
      setError({ text: (e as Error).message });
    } finally {
      setReading(false);
    }
  }

  async function submit() {
    if (pending.current || busy || (!text.trim() && !photo)) return;
    // Make room for the response without changing the learner's context preference.
    if (lesson.current) lesson.current.open = false;
    const prompt = text.trim() || prompts.check;
    const controller = new AbortController();
    pending.current = controller;
    setWaiting(true);
    setStopped(false);
    setError(undefined);
    try {
      const reply = await askTutor(
        {
          question: prompt,
          mode,
          context: includeContext ? context : '',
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
      update({ text: '' });
      setPhoto('');
    } catch (e) {
      if (controller.signal.aborted) setStopped(true);
      else setError({ text: (e as Error).message, retry: true });
    } finally {
      pending.current = null;
      setWaiting(false);
    }
  }

  return (
    <section className="tutor-chat" hidden={hidden}>
      {context && (
        <div className="tutor-chat-tools">
          <details className="tutor-context" ref={lesson}>
            <summary>
              <BookOpen size={15} />
              <span className="truncate">
                {title || 'Навчальні дані'}
                {!includeContext && ' · вимкнено'}
              </span>
              <ChevronDown size={14} />
            </summary>
            <TutorText text={context} />
            <label>
              <input
                type="checkbox"
                checked={includeContext}
                disabled={busy}
                onChange={(e) => update({ includeContext: e.target.checked })}
              />
              Додавати до наступних запитань
            </label>
          </details>
        </div>
      )}
      <div
        ref={log}
        className="tutor-log"
        role="log"
        aria-label="Діалог з репетитором"
        aria-live="polite"
      >
        {empty && (
          <div className="tutor-welcome">
            <TutorOrbit />
            <h3>{context ? 'Розберемо разом?' : 'З чим допомогти?'}</h3>
            {context ? (
              <p>
                Питання вже в полі нижче. Перед надсиланням можна змінити текст або вимкнути
                навчальні дані.
              </p>
            ) : (
              <div className="tutor-starters">
                {starters.map(([id, question, Icon]) => (
                  <button
                    type="button"
                    key={id}
                    disabled={reading}
                    onClick={() => {
                      update({ mode: id, text: question });
                      input.current?.focus();
                    }}
                  >
                    <Icon size={17} />
                    <span>{question}</span>
                    <ArrowUpRight size={15} />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {history.map((turn, index) => (
          <Reply key={index} turn={turn} />
        ))}
        {waiting && (
          <article>
            <Question text={text.trim() || prompts.check} photo={!!photo} />
            <p role="status" className="tutor-writing">
              <Sparkles size={17} />
              Формуємо відповідь
              <span aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            </p>
          </article>
        )}
      </div>
      <form
        id={formId}
        className="tutor-compose"
        onReset={(e) => {
          e.preventDefault();
          if (!busy) startNew();
        }}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {error && (
          <div role="alert" className="tutor-error ui-alert">
            <span>{error.text}</span>
            {error.retry && (
              <button type="submit" className="ui-link" disabled={busy}>
                <RefreshCw size={15} />
                Повторити
              </button>
            )}
          </div>
        )}
        {stopped && (
          <p role="status" className="ui-label">
            Запит зупинено. Можна змінити запитання й надіслати ще раз.
          </p>
        )}
        <div className="tutor-composer">
          {photo && !waiting && (
            <div className="tutor-attachment">
              <img
                className="tutor-photo"
                alt="Зображення для перевірки"
                src={'data:image/jpeg;base64,' + photo}
              />
              <span className="ui-label">Фото лише для цього запиту</span>
              <button
                type="button"
                className="ui-icon-btn ui-icon-btn-sm"
                aria-label="Вилучити вкладення"
                onClick={() => {
                  setPhoto('');
                  if (text === prompts.check) update({ text: '' });
                }}
              >
                <X size={16} />
              </button>
            </div>
          )}
          <textarea
            ref={input}
            value={waiting ? '' : text}
            onChange={(e) => update({ text: e.target.value })}
            readOnly={busy}
            rows={2}
            placeholder={
              waiting
                ? 'Чекаємо на відповідь…'
                : history.length
                  ? 'Уточніть запитання…'
                  : hints[mode]
            }
            aria-label="Запитання репетитору"
            maxLength={2000}
            onPaste={(e) => {
              const image = Array.from(e.clipboardData.files).find((file) =>
                file.type.startsWith('image/'),
              );
              if (image) {
                e.preventDefault();
                void attach(image);
              }
            }}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.shiftKey) return;
              if (e.metaKey || e.ctrlKey || window.matchMedia('(pointer: fine)').matches) {
                e.preventDefault();
                void submit();
              }
            }}
          />
          <div className="tutor-controls">
            <input
              hidden
              ref={picker}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const item = e.target.files?.[0];
                e.target.value = '';
                if (item) void attach(item);
              }}
            />
            <button
              type="button"
              className="ui-icon-btn"
              disabled={busy}
              aria-label={photo ? 'Змінити фото' : 'Додати фото'}
              title="Фото розв’язання без особистих даних · JPEG, PNG або WebP до 10 МБ"
              onClick={() => picker.current?.click()}
            >
              {reading ? (
                <LoaderCircle size={17} className="animate-spin" />
              ) : (
                <ImagePlus size={18} />
              )}
            </button>
            <label className="tutor-mode">
              <SlidersHorizontal size={14} />
              <span>{actions[mode]}</span>
              <ChevronDown size={14} />
              <select
                aria-label="Спосіб допомоги"
                value={mode}
                disabled={busy}
                onChange={(e) => {
                  const value = e.target.value as Mode;
                  const template = !text || text === prompts[mode];
                  update({ mode: value, text: template && context ? prompts[value] : text });
                }}
              >
                {Object.entries(actions).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {!waiting && text.length >= 1800 && (
              <span className="ui-label tutor-counter">{text.length}/2000</span>
            )}
            {waiting ? (
              <button
                key="stop"
                className="ui-btn ui-btn-secondary tutor-send"
                type="button"
                aria-label="Зупинити"
                onClick={() => pending.current?.abort()}
              >
                <Square size={14} />
                <span>Зупинити</span>
              </button>
            ) : (
              <button
                key="send"
                type="submit"
                className="ui-btn ui-btn-gold tutor-send"
                aria-label="Надіслати"
                title="Надіслати · Ctrl / ⌘ + Enter"
                disabled={reading || (!text.trim() && !photo)}
              >
                <Send size={16} />
                <span>Надіслати</span>
              </button>
            )}
          </div>
        </div>
        <p className="tutor-disclaimer">
          {providers[connection.provider]} отримає запит, вкладення та до 4 останніх пар реплік.
          Перевіряйте відповіді ШІ.
        </p>
      </form>
    </section>
  );
}
