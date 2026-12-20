import type { ClientFrame, ServerFrame } from '../types/battle';

const RETRY_DELAYS = [1_000, 2_000, 4_000, 8_000];

interface Listener {
  onOpening: (reconnecting: boolean) => void;
  onOpen: () => void;
  onError: () => void;
  onFrame: (frame: ServerFrame) => void;
  /** True when the server may accept another connection. */
  onClose: (code: number) => boolean;
}

type Socket = Pick<
  WebSocket,
  'send' | 'readyState' | 'close' | 'onopen' | 'onclose' | 'onmessage' | 'onerror'
>;
interface Transport {
  connect: () => Socket;
  later: (run: () => void, ms: number) => () => void;
}

const browser: Transport = {
  connect: () => {
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return new WebSocket(protocol + '//' + location.host + '/ws/team');
  },
  later: (run, ms) => {
    const handle = window.setTimeout(run, ms);
    return () => window.clearTimeout(handle);
  },
};

export function parseFrame(raw: unknown): ServerFrame | null {
  if (typeof raw !== 'string') return null;
  try {
    const frame = JSON.parse(raw);
    if (!frame || typeof frame !== 'object') return null;
    switch (frame.type) {
      case 'welcome':
        return typeof frame.callsign === 'string' ? frame : null;
      case 'error':
        return typeof frame.message === 'string' && typeof frame.code === 'string' ? frame : null;
      case 'queue':
        return frame.queue === null || typeof frame.queue?.expiresInMs === 'number' ? frame : null;
      case 'battle':
        return frame.battle === null ||
          (typeof frame.battle?.roomCode === 'string' && Array.isArray(frame.battle.seats))
          ? frame
          : null;
      default:
        return null;
    }
  } catch {
    return null;
  }
}

export function openBattleSocket(listener: Listener, transport: Transport = browser) {
  let socket: Socket | null = null;
  let failures = 0,
    closed = false;
  let cancel = transport.later(open, 0); // React may discard a mount before the first timer fires.

  function retry() {
    if (closed) return;
    const delay = RETRY_DELAYS[Math.min(failures++, RETRY_DELAYS.length - 1)];
    cancel = transport.later(open, delay);
  }

  function open() {
    if (closed) return;
    listener.onOpening(failures > 0);
    let current: Socket;
    try {
      current = transport.connect();
    } catch {
      listener.onError();
      if (listener.onClose(1006)) retry();
      return;
    }
    socket = current;
    current.onopen = () => {
      if (socket !== current) return;
      failures = 0;
      listener.onOpen();
    };
    current.onmessage = (event) => {
      if (socket !== current) return;
      const frame = parseFrame(event.data);
      if (frame) listener.onFrame(frame);
    };
    current.onerror = () => {
      if (socket === current) listener.onError();
    };
    current.onclose = (event) => {
      if (socket !== current) return;
      socket = null;
      if (listener.onClose(event.code)) retry();
    };
  }

  return {
    send(frame: ClientFrame) {
      if (socket?.readyState !== WebSocket.OPEN) return false;
      try {
        socket.send(JSON.stringify(frame));
        return true;
      } catch {
        return false;
      }
    },
    close() {
      closed = true;
      cancel();
      const current = socket;
      socket = null;
      current?.close();
    },
  };
}
