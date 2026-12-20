import type { Mode } from '../types/assistant';
export { actions, type Mode } from '../types/assistant';

/** Only private installations collect a key. Shared sites can pair with a separate
 * local program. Neither messages nor session credentials go to web storage. */
export const COMPANION = 'http://127.0.0.1:4147';
export const providers = {
  openai: 'OpenAI',
  claude: 'Claude',
  gemini: 'Gemini',
  ollama: 'Ollama',
} as const;

export const styles = { simple: 'Простими словами', detail: 'Покроково', brief: 'Стисло' };
export type Provider = keyof typeof providers;
export type Style = keyof typeof styles;
export interface Availability {
  personal: boolean;
  school?: boolean;
}
type Transport = 'personal' | 'school' | 'companion';
export interface Exchange {
  question: string;
  reply: string;
  withPhoto?: boolean;
}
export interface Connection {
  transport: Transport;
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

let active: { connection: Connection; ticket: string } | null = null;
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
  endpoint: 'connect' | 'availability' | 'session' | 'ask' | 'permit' | 'redeem',
  body: object,
  signal?: AbortSignal,
  { ticket, local, permit }: { ticket?: string; local?: boolean; permit?: string } = {},
): Promise<T> {
  const remove = endpoint === 'session';
  const headers = new Headers({ 'X-Mog-Tutor': '1', 'Content-Type': 'application/json' });
  if (ticket) headers.set('X-Tutor-Session', ticket);
  if (permit) headers.set('X-Tutor-Permit', permit);
  const timeout = AbortSignal.timeout(endpoint === 'ask' ? 85_000 : 20_000);
  let response: Response;
  try {
    response = await fetch((local ? COMPANION : '') + '/api/assistant/' + endpoint, {
      method: remove ? 'DELETE' : 'POST',
      body: remove ? undefined : JSON.stringify(body),
      headers,
      credentials: local ? 'omit' : 'same-origin',
      mode: local ? 'cors' : 'same-origin',
      referrerPolicy: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      keepalive: remove,
      signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    });
  } catch {
    if (signal?.aborted) throw new Error('Запит зупинено.');
    throw new Error(
      timeout.aborted
        ? 'Час очікування вичерпано.'
        : local
          ? 'Перевірте, чи працює локальна програма для цього сайту й чи браузер дозволяє доступ до локальної мережі.'
          : 'Немає зв’язку з сервером. Довідка та перевірка доступні без мережі.',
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

export async function availability(signal: AbortSignal) {
  return request<Availability>('availability', {}, signal);
}

function revoke(ticket: string, transport: Transport) {
  void request('session', {}, undefined, { ticket, local: transport === 'companion' }).catch(
    () => {},
  );
}

export function clearAssistantSession(): void {
  generation++;
  const old = active;
  active = null;
  clearTimeout(expiryTimer);
  if (!old) return;
  notify();
  revoke(old.ticket, old.connection.transport);
}

if (typeof window !== 'undefined') window.addEventListener('pagehide', clearAssistantSession);

export function getConnection(): Connection | null {
  return active?.connection ?? null;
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

async function grant(signal: AbortSignal) {
  const data = await request<{ permit: string }>('permit', {}, signal);
  if (!/^[\w-]{43}$/.test(data.permit)) throw new Error('Сайт не підтвердив доступ до помічника.');
  return data.permit;
}

export async function connect(
  provider: Provider,
  key: string,
  signal: AbortSignal,
  transport: 'personal' | 'school' = 'personal',
): Promise<Connection> {
  if (transport === 'school' && provider !== 'ollama') throw new Error('Доступна лише Ollama.');
  const started = generation;
  const data = await request<Session>(
    'connect',
    provider === 'ollama' ? { provider } : { provider, key: key.trim() },
    signal,
  );
  return openSession({ ...data, provider }, transport, signal, started);
}

export async function pairCompanion(code: string, signal: AbortSignal) {
  code = code.trim();
  if (!/^mog-[\w-]{16}$/.test(code))
    throw new Error('Вставте одноразовий код із локальної програми.');
  const started = generation;
  const permit = await grant(signal);
  if (started !== generation || signal.aborted) throw new Error('Підключення скасовано.');
  const data = await request<Session>('redeem', { code }, signal, { local: true, permit });
  return openSession(data, 'companion', signal, started);
}

function openSession(
  data: Session,
  transport: Transport,
  signal: AbortSignal,
  started: number,
): Connection {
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
    revoke(data.ticket, transport);
    throw new Error('Підключення скасовано.');
  }
  clearAssistantSession();
  const model =
    data.models.find((name) => /(?:[-_]mini|luna|haiku|flash)/i.test(name)) ?? data.models[0];
  const connection: Connection = {
    provider: data.provider,
    transport,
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
  const local = connection.transport === 'companion';
  const permit = local ? await grant(signal) : undefined;
  if (active?.ticket !== ticket) throw new Error('Підключення завершено.');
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
    { ticket, local, permit },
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
