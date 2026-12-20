import { createRng } from '../../../engine/prng';

export interface TerminalNetworkState {
  layers: Array<{ id: string; name: string; breached: boolean }>;
  firewallIntegrity: number; // 100 -> 0
  extractedPackets: number;
  logs: string[];
}

export interface TerminalCommandChallenge {
  kind: 'command';
  targetLayer: string;
  requiredCommand: string;
  quickTokens: string[];
  description: string;
}

export interface TerminalHexChallenge {
  kind: 'hex_grid';
  targetLayer: string;
  targetHex: string;
  cells: string[]; // 9 hex values (3x3)
  targetIndex: number;
  description: string;
}

export type TerminalActionChallenge = TerminalCommandChallenge | TerminalHexChallenge;

const TERMINAL_LAYERS = ['PROXY-01', 'FIREWALL-X', 'KERNEL-RING0', 'DATA-VAULT'];

const EXPLOIT_COMMANDS = [
  {
    cmd: 'bypass --port 443',
    tokens: ['bypass', '--port', '443', '--drop'],
    desc: 'Обійдіть захищений HTTPS-шлюз вузла',
  },
  {
    cmd: 'decrypt --aes 256',
    tokens: ['decrypt', '--aes', '256', '--null'],
    desc: 'Розшифруйте пакет доступу AES-256',
  },
  {
    cmd: 'inject --root ok',
    tokens: ['inject', '--root', 'ok', '--deny'],
    desc: 'Виконайте ін’єкцію root-токена у ядро',
  },
  {
    cmd: 'patch --crc sync',
    tokens: ['patch', '--crc', 'sync', '--halt'],
    desc: 'Синхронізуйте контрольну суму сервера',
  },
  {
    cmd: 'extract --vault all',
    tokens: ['extract', '--vault', 'all', '--lock'],
    desc: 'Вивантажте зашифрований архів даних',
  },
];

export function createTerminalNetwork(): TerminalNetworkState {
  return {
    layers: TERMINAL_LAYERS.map((name, i) => ({ id: `layer-${i}`, name, breached: false })),
    firewallIntegrity: 100,
    extractedPackets: 0,
    logs: [
      '[BOOT] Ініціалізація термінала злому v4.2...',
      '[NET] Знайдено 4 захищені рівні фаєрволу. Розв’яжіть формулу для отримання root-ключа.',
    ],
  };
}

export function generateTerminalChallenge(
  roundIndex: number,
  seed: number,
): TerminalActionChallenge {
  const rng = createRng(seed + roundIndex * 3571);
  const targetLayer = TERMINAL_LAYERS[roundIndex % TERMINAL_LAYERS.length];

  if (roundIndex % 2 === 0) {
    const preset = EXPLOIT_COMMANDS[(roundIndex + rng.int(0, 4)) % EXPLOIT_COMMANDS.length];
    return {
      kind: 'command',
      targetLayer,
      requiredCommand: preset.cmd,
      quickTokens: rng.shuffle([...preset.tokens]),
      description: `${preset.desc}. Введіть у консоль або зберіть команду: ${preset.cmd}`,
    };
  }

  const hexPool = [
    '4A',
    '7F',
    'C2',
    '9E',
    'B1',
    '3D',
    'E8',
    '5C',
    '1F',
    'A4',
    '6B',
    'D0',
    '8E',
    '2A',
    'F3',
  ];
  const picked = rng.shuffle(hexPool).slice(0, 9);
  const targetIndex = rng.int(0, 8);
  const targetHex = picked[targetIndex];
  return {
    kind: 'hex_grid',
    targetLayer,
    targetHex,
    cells: picked,
    targetIndex,
    description: `Вразливий байт у пам’яті ${targetLayer}: знайдіть і активуйте сигнатуру [ 0x${targetHex} ]`,
  };
}

function matchesCommand(input: string, expected: string) {
  return input.trim().toLowerCase().replace(/\s+/g, ' ') === expected.trim().toLowerCase();
}

export function evaluateTerminalCommand(
  challenge: TerminalCommandChallenge,
  rawInput: string,
): { success: boolean; bonusPoints: number; integrityDrop: number; logLine: string } {
  if (matchesCommand(rawInput, challenge.requiredCommand)) {
    return {
      success: true,
      bonusPoints: 165,
      integrityDrop: 25,
      logLine: `[OK] root@${challenge.targetLayer}:~$ ${challenge.requiredCommand} -> ЗЛАМ УСПІШНИЙ (+165 очок)`,
    };
  }
  return {
    success: false,
    bonusPoints: 0,
    integrityDrop: 0,
    logLine: `[ERR] Синтаксична помилка «${rawInput.trim() || 'порожньо'}». Очікувалось: ${challenge.requiredCommand}`,
  };
}

export type TerminalPuzzleKind = 'process_kill' | 'port_breach' | 'packet_decrypt';

export interface TerminalSmartPuzzle {
  kind: TerminalPuzzleKind;
  targetLayer: string;
  promptLines: string[];
  syntaxHint: string;
  verb: 'kill' | 'breach' | 'decrypt';
  expectedArg: string;
  expectedCommand: string;
  clueText: string;
}

const SAFE_PROC_NAMES = ['systemd', 'sshd_auth', 'net_sync', 'kworker', 'journald', 'udev_bus'];
const ROGUE_PROC_NAMES = ['ice_guard', 'crypt_worm', 'fw_daemon', 'trap_watch'];
const PORT_POOL = ['22', '80', '443', '3306', '5432', '6379', '8080', '8443'];

export function generateTerminalPuzzle(roundIndex: number, seed: number): TerminalSmartPuzzle {
  const rng = createRng(seed + roundIndex * 4099);
  const targetLayer = TERMINAL_LAYERS[roundIndex % TERMINAL_LAYERS.length];
  const variant = roundIndex % 3;

  if (variant === 0) {
    const safeNames = rng.shuffle(SAFE_PROC_NAMES).slice(0, 3);
    const rogueName = rng.pick(ROGUE_PROC_NAMES);
    const rogueIdx = rng.int(0, 3);
    const usedPids = new Set<number>();
    const nextPid = () => {
      let pid = rng.int(1200, 9800);
      while (usedPids.has(pid)) pid += 17;
      usedPids.add(pid);
      return pid;
    };

    let roguePid = 0;
    const rows: string[] = ['PID   NAME         CPU%  STATE'];
    let safeCursor = 0;
    for (let i = 0; i < 4; i++) {
      const pid = nextPid();
      if (i === rogueIdx) {
        roguePid = pid;
        const cpu = rng.int(96, 99);
        rows.push(`${pid}  ${rogueName.padEnd(11, ' ')}  ${cpu}%   ALERT`);
      } else {
        const name = safeNames[safeCursor++];
        const cpu = rng.int(2, 14);
        rows.push(`${pid}  ${name.padEnd(11, ' ')}  ${String(cpu).padStart(2, ' ')}%   OK`);
      }
    }

    const arg = String(roguePid);
    return {
      kind: 'process_kill',
      targetLayer,
      promptLines: ['$ ps --watch', ...rows],
      syntaxHint: 'Синтаксис: kill <PID>',
      verb: 'kill',
      expectedArg: arg,
      expectedCommand: `kill ${arg}`,
      clueText: 'Знайдіть PID перевантаженого захисного процесу (CPU > 90%) і зупиніть його.',
    };
  }

  if (variant === 1) {
    const ports = rng.shuffle(PORT_POOL).slice(0, 4);
    const vulnIdx = rng.int(0, 3);
    const vulnPort = ports[vulnIdx];
    const rows: string[] = ['PORT   PROTO  STATUS'];
    for (let i = 0; i < ports.length; i++) {
      const p = ports[i].padEnd(5, ' ');
      const status = i === vulnIdx ? 'OPEN [VULN]' : i % 2 === 0 ? 'LOCKED' : 'CLOSED';
      rows.push(`${p}  TCP    ${status}`);
    }

    return {
      kind: 'port_breach',
      targetLayer,
      promptLines: [`$ nmap ${targetLayer.toLowerCase()}`, ...rows],
      syntaxHint: 'Синтаксис: breach <PORT>',
      verb: 'breach',
      expectedArg: vulnPort,
      expectedCommand: `breach ${vulnPort}`,
      clueText: 'Знайдіть відкритий вразливий порт [VULN] у скані мережі та пробийте його.',
    };
  }

  const mathPresets: Array<{ line: string; ans: number }> = (() => {
    const r = rng.int(3, 9);
    const i = rng.int(2, 9);
    const m = rng.int(3, 12);
    const a = rng.int(2, 8);
    const t = rng.int(3, 9);
    const v = rng.int(8, 25);
    const base = rng.int(4, 12) * 2;
    const h = rng.int(3, 9);
    return [
      { line: `PKT: U = ${i * r} V, R = ${r} Om  ->  I = U / R = ?`, ans: i },
      { line: `PKT: m = ${m} kg, a = ${a} m/s2  ->  F = m * a = ?`, ans: m * a },
      { line: `PKT: s = ${v * t} m, t = ${t} s  ->  v = s / t = ?`, ans: v },
      { line: `PKT: a = ${base}, h = ${h}  ->  S = (a * h) / 2 = ?`, ans: (base * h) / 2 },
    ];
  })();
  const chosen = rng.pick(mathPresets);
  const arg = String(chosen.ans);

  return {
    kind: 'packet_decrypt',
    targetLayer,
    promptLines: ['$ inspect --packet cipher.dat', chosen.line, 'KEY = ціле число результату'],
    syntaxHint: 'Синтаксис: decrypt <KEY>',
    verb: 'decrypt',
    expectedArg: arg,
    expectedCommand: `decrypt ${arg}`,
    clueText: 'Обчисліть числовий ключ із перехопленого пакета та розшифруйте канал.',
  };
}

export function evaluateTerminalPuzzle(
  puzzle: TerminalSmartPuzzle,
  rawInput: string,
): { success: boolean; bonusPoints: number; integrityDrop: number; logLine: string } {
  if (matchesCommand(rawInput, puzzle.expectedCommand)) {
    return {
      success: true,
      bonusPoints: 175,
      integrityDrop: 25,
      logLine: `[OK] root@${puzzle.targetLayer}:~$ ${puzzle.expectedCommand} -> ВУЗОЛ ПРОБИТО`,
    };
  }
  return {
    success: false,
    bonusPoints: 0,
    integrityDrop: 0,
    logLine: `[ERR] «${rawInput.trim() || 'порожньо'}» відхилено. Очікувалось: ${puzzle.expectedCommand}`,
  };
}
