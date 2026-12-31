import type { Mode } from '../types/assistant';
export { actions, type Mode } from '../types/assistant';

export const providers = {
  openrouter: 'OpenRouter',
  openai: 'OpenAI',
  claude: 'Claude',
  gemini: 'Gemini',
} as const;

export const styles = { simple: 'Простими словами', detail: 'Покроково', brief: 'Стисло' };
export type Provider = keyof typeof providers;
export type Style = keyof typeof styles;
export interface Availability {
  personal: boolean;
  saved: Provider[];
}
export interface Exchange {
  question: string;
  reply: string;
  withPhoto?: boolean;
}
export interface TutorDraft {
  mode: Mode;
  text: string;
  context: string;
  title?: string;
  includeContext?: boolean;
}
interface Conversation {
  draft: TutorDraft;
  history: Exchange[];
}
export interface Connection {
  provider: Provider;
  models: string[];
  model: string;
  expires: number;
  style: Style;
}

interface Turn {
  question: string;
  mode: Mode;
  context: string;
  history: Exchange[];
  photo?: string;
}

let active: { connection: Connection; ticket: string; conversation?: Conversation } | null = null;
let generation = 0;
let expiryTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

export function subscribeConnection(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notify() {
  for (const listener of listeners) listener();
}

async function request<T>(
  endpoint:
    'connect' | `resume/${Provider}` | `keys/${Provider}` | 'availability' | 'session' | 'ask',
  body: object,
  signal?: AbortSignal,
  ticket?: string,
  uid?: string,
): Promise<T> {
  const remove = endpoint === 'session' || endpoint.startsWith('keys/');
  const headers = new Headers({ 'X-Mog-Tutor': '1', 'Content-Type': 'application/json' });
  if (uid) headers.set('X-Mog-Account', uid);
  if (ticket) headers.set('X-Tutor-Session', ticket);
  const timeout = AbortSignal.timeout(endpoint === 'ask' ? 85_000 : 20_000);
  let response: Response;
  try {
    response = await fetch('/api/assistant/' + endpoint, {
      method: remove ? 'DELETE' : 'POST',
      body: remove ? undefined : JSON.stringify(body),
      headers,
      credentials: 'same-origin',
      mode: 'same-origin',
      referrerPolicy: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      keepalive: endpoint === 'session',
      signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    });
  } catch {
    if (signal?.aborted) throw new Error('Запит зупинено.');
    throw new Error(
      timeout.aborted
        ? 'Час очікування вичерпано.'
        : 'Немає зв’язку з помічником. Перевірте підключення до інтернету.',
    );
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (response.status === 401 && ticket && ticket === active?.ticket) clearAssistantSession();
  if (!response.ok || !data) {
    throw new Error(typeof data?.error === 'string' ? data.error : 'Сервіс помічника недоступний.');
  }
  return data as T;
}

export async function availability(signal: AbortSignal, uid?: string) {
  const result = await request<Availability>('availability', {}, signal, undefined, uid);
  if (
    typeof result.personal !== 'boolean' ||
    !Array.isArray(result.saved) ||
    result.saved.some((name) => typeof name !== 'string' || !Object.hasOwn(providers, name))
  ) {
    throw new Error('Оновіть сторінку, щоб підключитися до нової версії помічника.');
  }
  return result;
}

function revoke(ticket: string) {
  void request('session', {}, undefined, ticket).catch(() => {});
}

export function clearAssistantSession(): void {
  generation++;
  const old = active;
  active = null;
  clearTimeout(expiryTimer);
  if (!old) return;
  notify();
  revoke(old.ticket);
}

if (typeof window !== 'undefined') window.addEventListener('pagehide', clearAssistantSession);

export function getConnection(): Connection | null {
  return active?.connection ?? null;
}

// Keep one thread in this tab, only for the lifetime of the current connection.
// Neither images nor the API key belong in this snapshot.
export function getConversation() {
  return active?.conversation;
}

export function rememberConversation(connection: Connection, conversation: Conversation) {
  if (active?.connection === connection) active.conversation = conversation;
}

export function configure(model: string, style: Style) {
  if (!active || !getConnection()?.models.includes(model))
    throw new Error('Підключіть модель знову.');
  const connection = { ...active.connection, model, style };
  active.connection = connection;
  notify();
  return connection;
}

interface Session {
  ticket: string;
  models: string[];
  lifetime: number;
  provider: Provider;
}

export async function connect(
  provider: Provider,
  key: string,
  signal: AbortSignal,
  uid: string,
): Promise<Connection> {
  const started = generation;
  const data = await request<Session>(
    'connect',
    { provider, key: key.trim() },
    signal,
    undefined,
    uid,
  );
  return openSession({ ...data, provider }, signal, started);
}

export async function resumeTutor(provider: Provider, signal: AbortSignal, uid: string) {
  const started = generation;
  const data = await request<Session>(`resume/${provider}`, {}, signal, undefined, uid);
  return openSession(data, signal, started);
}

export function removeKey(provider: Provider, signal: AbortSignal, uid: string) {
  return request<void>(`keys/${provider}`, {}, signal, undefined, uid);
}

function openSession(data: Session, signal: AbortSignal, started: number): Connection {
  if (
    !data.ticket ||
    !Array.isArray(data.models) ||
    !data.models.length ||
    !data.lifetime ||
    !Object.hasOwn(providers, data.provider)
  ) {
    throw new Error('Сервер не надав список моделей.');
  }
  if (signal.aborted || started !== generation) {
    revoke(data.ticket);
    throw new Error('Підключення скасовано.');
  }
  clearAssistantSession();
  const model =
    data.models.find((name) => /(?:[-_]mini|luna|haiku|flash)/i.test(name)) ?? data.models[0];
  const connection: Connection = {
    provider: data.provider,
    model,
    models: data.models,
    expires: Date.now() + data.lifetime * 1000,
    style: 'simple',
  };
  active = { connection, ticket: data.ticket };
  expiryTimer = setTimeout(clearAssistantSession, data.lifetime * 1000);
  notify();
  return connection;
}

export async function askTutor({ history, ...turn }: Turn, signal: AbortSignal): Promise<string> {
  const connection = getConnection();
  if (!connection || !active) throw new Error('Підключіть модель у налаштуваннях.');
  const { ticket } = active;
  const data = await request<{ reply: string }>(
    'ask',
    {
      ...turn,
      model: connection.model,
      style: connection.style,
      history: history
        .slice(-4)
        .map(({ question, reply }) => ({ question, reply: reply.slice(0, 4000) })),
    },
    signal,
    ticket,
  );
  if (active?.ticket !== ticket || !data.reply?.trim()) throw new Error('Підключення завершено.');
  return data.reply;
}

/** Resample a single user-selected image into a bounded JPEG, stripping file metadata. */
export async function preparePhoto(file: File): Promise<string> {
  if (
    !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
    file.size > 10 * 1024 * 1024
  ) {
    throw new Error('Виберіть JPEG, PNG або WebP до 10 МБ.');
  }
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) throw new Error('Не вдалося відкрити фото.');
  try {
    const scale = Math.min(1, 1440 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Спробуйте інший браузер для фото.');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.86, 0.7, 0.5]) {
      const jpeg = canvas.toDataURL('image/jpeg', quality).split(',')[1];
      if (jpeg && jpeg.length <= 1_400_000) return jpeg;
    }
    throw new Error('Фото завелике. Обріжте його до розв’язання.');
  } finally {
    image.close();
  }
}
