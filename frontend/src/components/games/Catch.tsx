import { memo, useCallback, useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { Timer } from 'lucide-react';
import {
  BOOST_MS,
  CATCH_MS,
  LOOT_POINTS,
  lootActive,
  type LootDrop,
  type LootKind,
} from '../../engine/games/loot';
import { soundEngine } from '../../services/sound';
import { useGameHotkeys } from '../useGameHotkeys';
import './catch.css';

const lootNames = {
  coin: 'Монета',
  gem: 'Алмаз',
  crown: 'Корона',
  bolt: 'Блискавка',
  rock: 'Камінь',
  bomb: 'Бомба',
};

function signed(points: number) {
  return (points > 0 ? '+' : points < 0 ? '−' : '') + Math.abs(points);
}

function valueOf(kind: LootKind, boosted = false) {
  const points = LOOT_POINTS[kind];
  if (kind === 'bolt') return '×2';
  return signed(boosted && points > 0 ? points * 2 : points);
}

/** Individual SVG paint IDs let the lobby and the live game share the same artwork. */
export const LootIcon = memo(function LootIcon({
  kind,
  size = 32,
}: {
  kind: LootKind;
  size?: number;
}) {
  const id = useId();
  const gold = 'url(#' + id + ')';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      aria-hidden="true"
      focusable="false"
      strokeLinejoin="round"
    >
      {(kind === 'coin' || kind === 'crown') && (
        <defs>
          <linearGradient id={id} x1="0.15" y1="0" x2="0.65" y2="1">
            <stop stopColor="#fffcd9" />
            <stop offset=".28" stopColor="#ffdf65" />
            <stop offset=".48" stopColor="#fff5a0" />
            <stop offset=".65" stopColor="#ffc02e" />
            <stop offset="1" stopColor="#ef7412" />
          </linearGradient>
        </defs>
      )}
      {kind === 'coin' && (
        <g transform="rotate(-12 40 40)">
          <circle cx="40" cy="43" r="32" fill="#a44b08" stroke="#ffb738" strokeWidth="2" />
          <path
            d="M16 60v5m7 0v5m8-3v6m9-5v7m9-8v6m8-8v5m7-10v5"
            stroke="#ffd456"
            strokeWidth="3"
          />
          <circle cx="40" cy="37" r="32" fill={gold} stroke="#fff4ba" strokeWidth="2" />
          <circle cx="40" cy="37" r="24" fill="#e68512" stroke="#fffcba" strokeWidth="1.5" />
          <circle cx="40" cy="39" r="22" fill="#ffb629" />
          <path d="M20 38a20 20 0 0 1 31-15L24 51a20 20 0 0 1-4-13" fill="#ffd95c" />
          <g stroke="#b3630c" strokeWidth="5" strokeLinecap="round">
            <path id={id + 'alpha'} d="M52 28c-1 8-8 22-17 22-11 0-9-21 2-21 12 0 6 24 17 19" />
            <use href={'#' + id + 'alpha'} y="-2.5" stroke="#fff8af" />
          </g>
          <path d="m19 7 2 8 8 2-8 2-2 8-2-8-8-2 8-2z" fill="white" />
        </g>
      )}
      {kind === 'gem' && (
        <g>
          <path d="M5 30 21 10h38l16 20-35 40z" fill="#2c9fff" stroke="#c2ffff" strokeWidth="3" />
          <path d="M5 30h70L40 70z" fill="#0c5acd" />
          <path d="m5 30 22-1 13 41z" fill="#3edaff" />
          <path d="m27 29 26 1-13 40z" fill="#1989fe" />
          <path d="m21 10 6 19 13-19 13 20 6-20z" fill="#71ecff" />
          <path d="M5 30 21 10l6 19 13-19 13 20z" fill="#ccffff" />
          <path d="M59 10 53 30h22z" fill="#53cfff" />
          <path
            d="M6 30h68M21 11l6 19 13 39 13-39 6-19M27 30l13-20 13 20"
            stroke="#dcffff"
            strokeWidth="1.5"
          />
          <path d="m24 11 3 14 13 4-13 2-3 12-2-12-13-2 13-3z" fill="white" />
        </g>
      )}
      {kind === 'crown' && (
        <g>
          <path
            d="m6 23 20 14 14-24 14 24 20-14-9 40H15z"
            fill={gold}
            stroke="#fff7ae"
            strokeWidth="2.5"
          />
          <path d="m14 34 8 15 11-1-7-7-3 1zm52 0-8 15-11-1 7-7 3 1z" fill="#c6680c" />
          <path
            d="M14 55q26-5 52 0v11q-26-5-52 0z"
            fill="#c46712"
            stroke="#ffcd4e"
            strokeWidth="4"
          />
          <path d="M15 58q25-5 50 0v6q-25-5-50 0z" fill={gold} />
          <path d="m40 26 10 13-10 13-10-13z" fill="#b31647" stroke="#fff0a1" strokeWidth="3" />
          <path d="m40 28 7 11h-14z" fill="#ff8297" />
          <path d="m33 39 7-11v21z" fill="#fa3355" />
          {[
            [7, 22],
            [40, 11],
            [73, 22],
          ].map(([cx, cy]) => (
            <circle
              key={cx}
              cx={cx}
              cy={cy}
              r="5.5"
              fill={gold}
              stroke="#fff8c2"
              strokeWidth="1.8"
            />
          ))}
          <path d="m24 50 2 8 8 2-8 2-2 8-2-8-8-2 8-2z" fill="white" />
        </g>
      )}
      {kind === 'bomb' && (
        <g>
          <path d="M43 22Q46 1 57 14l7 5" stroke="#ffbb59" strokeWidth="5" />
          <path
            d="m63 2 2 9 9-5-5 9 10 2-10 2 6 10-10-6-3 10-3-11-10 3 7-7-10-4 11-1z"
            fill="#ff613a"
          />
          <path d="m63 8 2 7 7 2-7 2-2 7-2-7-7-2 7-2z" fill="#fffcaf" />
          <path d="m33 24 2-9 17 5-2 9" stroke="#ff927b" strokeWidth="2" fill="#5f4452" />
          <circle cx="36" cy="47" r="27" fill="#211931" stroke="#ff7660" strokeWidth="3.5" />
          <path d="M12 47a24 24 0 0 1 45-12Q21 28 18 62z" fill="#633c56" />
          <path d="M19 37q4-7 12-9" stroke="#ffaf99" strokeWidth="3" strokeLinecap="round" />
          <path d="M24 47a12 11 0 1 1 24 0q0 6-5 8v5H29v-5q-5-2-5-8" fill="#ffe6d3" />
          <path d="M28 45l7 3q-6 8-7-3m16 0-7 3q6 8 7-3" fill="#7c1821" />
          <path d="M34 57v4m4-4v4" stroke="#1e162c" strokeWidth="2" />
        </g>
      )}
      {kind === 'rock' && (
        <g>
          <path
            d="m7 49 9-29 20-8 22 6 15 24-5 18-22 9-26-5z"
            fill="#4c5c75"
            stroke="#c4cedd"
            strokeWidth="3"
          />
          <path d="m7 49 9-29 15 7-6 19z" fill="#95a7b9" />
          <path d="m16 20 20-8 22 6-27 9z" fill="#cfdaea" />
          <path d="m31 27 27-9-3 12-30 16z" fill="#73839c" />
          <path d="M58 18 73 42 55 30z" fill="#8898ab" />
          <path d="M68 60 46 69l-4-11 13-28 18 12z" fill="#29364e" />
          <path d="M7 49 25 46l17 12-22 6z" fill="#657691" />
          <path d="M27 44h26" stroke="#4a2d42" strokeWidth="11" strokeLinecap="round" />
          <path d="M27 43h26" stroke="#ff8b7c" strokeWidth="6" strokeLinecap="round" />
        </g>
      )}
      {kind === 'bolt' && (
        <g>
          <path
            d="m16 15 3 7 8 1-7 4-1 8-4-7-7-1 6-5zm49 31 2 8 7 3-7 1-5 7v-8l-6-5 8 1z"
            fill="#ecceff"
          />
          <path
            d="m54 4-38 40 16 4-8 28 41-43-19-3z"
            fill="#8439da"
            stroke="#d1a1ff"
            strokeWidth="5"
          />
          <path
            d="m54 4-38 38 21 1-13 33 37-42-21 1z"
            fill="#f5edff"
            stroke="#fff"
            strokeWidth="2"
          />
          <path d="m37 43 24-9-37 42z" fill="#dda3ff" />
          <path d="m54 4-38 38 24-7z" fill="#e4baff" />
        </g>
      )}
    </svg>
  );
});

export function LootLegend() {
  return (
    <div className="mcf-guide">
      <ul className="mcf-legend" aria-label="Предмети у Скарбничці">
        {(Object.keys(lootNames) as LootKind[]).map((kind) => (
          <li key={kind} data-kind={kind}>
            <LootIcon kind={kind} />
            <span>
              {lootNames[kind]}{' '}
              <strong>
                {valueOf(kind)}
                {kind === 'bolt' && ' · 3 с'}
              </strong>
            </span>
          </li>
        ))}
      </ul>
      <small>Блискавка подвоює лише бали за скарби.</small>
    </div>
  );
}

/** A quiet observatory behind the bright, interactive pieces. */
const Observatory = memo(function Observatory() {
  return (
    <div className="mcf-sky" aria-hidden="true">
      <svg className="mcf-orbits" viewBox="-300 -160 600 320" fill="none" stroke="currentColor">
        <circle r="113" />
        <circle r="121" strokeDasharray="1 6.92" strokeWidth="4" />
        <circle r="95" strokeDasharray="3 8" />
        <ellipse rx="280" ry="61" transform="rotate(-21)" />
        <ellipse rx="280" ry="61" transform="rotate(21)" />
        <path d="M0-143V143M-143 0H143" strokeDasharray="2 8" />
        <path
          d="m0-126 5 13-5 13-5-13zm0 226 5 13-5 13-5-13zm-126-100 13-5 13 5-13 5zm226 0 13-5 13 5-13 5z"
          fill="currentColor"
        />
        <circle cx="172" cy="-114" r="5" fill="currentColor" />
        <circle cx="-226" cy="-55" r="4" fill="currentColor" />
      </svg>
      <svg className="mcf-cliffs" viewBox="0 0 800 140" preserveAspectRatio="none">
        <path fill="#213665" d="m0 18 144 50 69-20 173 58L540 54l30 9 80-39 60 19 90-36v133H0Z" />
        <path
          fill="#192b55"
          d="m0 43 66-9 79 43 103-10 44 16 41-6 119 24 125-26 43-18 32 8 77-38 71 7v106H0Z"
        />
        <path
          fill="#101f42"
          d="m0 8 58 29 43 1 68 44 102 8 49 21 110 6 64-16 70-8 74-23 30 6 132-63v127H0Z"
        />
      </svg>
      {['left', 'right'].map((edge) => (
        <svg key={edge} className={'mcf-crystals mcf-' + edge} viewBox="0 0 170 120">
          <path
            fill="#364990"
            d="M0 22 11 2l24 24 11 60 9-23 23-17 4 29-15 26 28-6 35 12 40 13H0Z"
          />
          <path fill="#6281e0" d="m0 22 11-20 8 32 16-8-24-24 8 32L0 45Zm55 41 23-17-7 30Z" />
          <path fill="#8678ed" d="m11 2 24 24-16 8Zm44 61 16 13-26 27z" />
          <path fill="#273866" d="M0 45 19 34l15 68L0 80zm71 31 7-30 4 29-15 26-10 1z" />
          <path fill="#0b1631" d="M0 72 21 66l21 28 14-5 32 15 20-3 62 19H0Z" />
          <path fill="#36497e" d="m0 72 21-6 21 28zm42 22 14-5 32 15zm46 10 20-3 62 19z" />
        </svg>
      ))}
    </div>
  );
});

interface CatchProps {
  drops: LootDrop[];
  startedAt: number;
  end: number;
  taken: string[];
  boostUntil: number;
  score: number;
  onCollect: (id: string) => void;
}

interface Pick {
  drop: LootDrop;
  x: number;
  y: number;
}

interface Burst extends Pick {
  amount: string;
  title: string;
  expires: number;
}

const lanes = [0, 1, 2, 3];

function FlyingDrop({
  drop,
  startedAt,
  boosted,
  onPick,
}: {
  drop: LootDrop;
  startedAt: number;
  boosted: boolean;
  onPick: (drop: LootDrop, button: HTMLButtonElement) => boolean;
}) {
  // Seek into a throw on mount (e.g. after reconnecting). Snapshots never rewind a live arc.
  const [delay] = useState(() => Math.min(0, startedAt + drop.startMs - Date.now()));
  const [pending, setPending] = useState(false);
  const arc = drop.durationMs + drop.lane * 53 + drop.startMs;
  const value = valueOf(drop.kind, boosted);
  const style = {
    '--throw-duration': drop.durationMs + 'ms',
    '--throw-delay': delay + 'ms',
    '--throw-top': (arc % 31) + '%',
    '--throw-from': (arc % 2 ? arc % 20 : 100 - (arc % 20)) + '%',
    '--throw-to': (arc % 2 ? 100 - (arc % 22) : arc % 22) + '%',
  } as CSSProperties;
  function pick(element: HTMLButtonElement) {
    if (!pending && onPick(drop, element)) setPending(true);
  }
  return (
    <div className="mcf-flight" style={style}>
      <div className="mcf-arc">
        <button
          type="button"
          className="mcf-item"
          data-lane={drop.lane}
          data-kind={drop.kind}
          disabled={pending}
          aria-label={lootNames[drop.kind] + ', ' + value + ', клавіша ' + (drop.lane + 1)}
          aria-keyshortcuts={String(drop.lane + 1)}
          onPointerDown={(event) => {
            // A fast-moving item can leave the pointer before release.
            if (event.button === 0) pick(event.currentTarget);
          }}
          onClick={(event) => pick(event.currentTarget)}
        >
          <LootIcon kind={drop.kind} size={80} />
          <span>{value}</span>
        </button>
      </div>
    </div>
  );
}

function seconds(durationMs: number) {
  return (Math.ceil(durationMs / 100) / 10).toFixed(1).replace('.', ',') + ' с';
}

export function Catch(props: CatchProps) {
  return <CatchRound key={props.drops[0]?.id} {...props} />;
}

function CatchRound({ drops, startedAt, end, taken, boostUntil, score, onCollect }: CatchProps) {
  const field = useRef<HTMLDivElement>(null);
  const requests = useRef(new Map<string, Pick>());
  const lastScore = useRef(score);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [now, setNow] = useState(Date.now);
  const stop = Math.min(startedAt + CATCH_MS, end);
  const remaining = Math.max(0, stop - Math.max(now, startedAt));
  const running = remaining > 0;
  const boost = now < startedAt ? 0 : Math.min(BOOST_MS, remaining, boostUntil - now);

  useEffect(() => {
    // CSS animates the throws. Only the tenths of a second and availability need React.
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 50);
    return () => window.clearInterval(timer);
  }, [running]);

  useEffect(() => {
    // Confirm pickups from the authoritative score, including a penalty clipped to zero.
    const delta = score - lastScore.current;
    lastScore.current = score;
    const confirmed: Pick[] = [];
    for (const id of taken) {
      const request = requests.current.get(id);
      if (!request) continue;
      requests.current.delete(id);
      confirmed.push(request);
    }
    // A single snapshot can acknowledge several rapid taps. Show the net change once.
    const latest = confirmed.at(-1);
    if (!latest) return;
    const time = Date.now();
    const burst = {
      ...latest,
      title: confirmed.map(({ drop }) => lootNames[drop.kind]).join(', '),
      amount: confirmed.every(({ drop }) => drop.kind === 'bolt') ? '×2' : signed(delta),
      expires: time + 710,
    };
    setBursts((old) => [...old.filter((b) => b.expires > time), burst]);
  }, [taken, score]);

  function pick(drop: LootDrop, button: HTMLButtonElement) {
    const time = Date.now();
    if (
      !field.current ||
      time >= stop ||
      !lootActive(drop, time - startedAt) ||
      taken.includes(drop.id) ||
      requests.current.has(drop.id)
    )
      return false;
    const bounds = field.current.getBoundingClientRect();
    const item = button.getBoundingClientRect();
    requests.current.set(drop.id, {
      drop,
      x: ((item.left + item.width / 2 - bounds.left) / bounds.width) * 100,
      y: ((item.top + item.height / 2 - bounds.top) / bounds.height) * 100,
    });
    onCollect(drop.id);
    if (LOOT_POINTS[drop.kind] < 0) soundEngine.playWrong('treasure');
    else if (drop.kind === 'bolt') soundEngine.playCorrect('treasure', 4);
    else soundEngine.playCoinPickup(taken.length + 1);
    return true;
  }

  useGameHotkeys(
    useCallback((event: KeyboardEvent) => {
      if (
        event.repeat ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.defaultPrevented ||
        !/^[1-4]$/.test(event.key)
      )
        return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || target.closest('input,textarea,select'))
      )
        return;
      field.current
        ?.querySelector<HTMLButtonElement>('[data-lane="' + (Number(event.key) - 1) + '"]')
        ?.click();
    }, []),
  );

  const announcement = bursts.at(-1);
  return (
    <section
      className="mcf-catch"
      aria-label="Ловіть скарби"
      data-boost={boost > 0}
      data-urgent={remaining <= 2000}
    >
      <div className="mcf-frame">
        <div className="mcf-header">
          <h2>Ловіть скарби</h2>
          {boost > 0 && (
            <strong className="mcf-boost" aria-label={'Подвійні бали ще ' + seconds(boost)}>
              <LootIcon kind="bolt" size={22} /> ×2 <span>{seconds(boost)}</span>
            </strong>
          )}
          <strong className="mcf-timer" role="timer" aria-label="До кінця збору">
            <Timer size={19} aria-hidden="true" /> {seconds(remaining)}
          </strong>
        </div>
        <div className="mcf-meter" aria-hidden="true">
          <span style={{ transform: 'scaleX(' + remaining / CATCH_MS + ')' }} />
        </div>
        <div className="mcf-field" ref={field}>
          <Observatory />
          {lanes.map((lane) => {
            const drop =
              running &&
              drops.find(
                (d) => d.lane === lane && lootActive(d, now - startedAt) && !taken.includes(d.id),
              );
            return (
              <div className="mcf-lane" key={lane}>
                <div className="mcf-range">
                  {drop && (
                    <FlyingDrop
                      key={drop.id}
                      drop={drop}
                      startedAt={startedAt}
                      boosted={boost > 0}
                      onPick={pick}
                    />
                  )}
                </div>
                <kbd aria-hidden="true">{lane + 1}</kbd>
              </div>
            );
          })}
          {bursts
            .filter((b) => b.expires > now && running)
            .map(({ drop, amount, x, y }) => (
              <span
                key={drop.id}
                className="mcf-burst"
                data-kind={drop.kind}
                aria-hidden="true"
                style={{ left: x + '%', top: y + '%' }}
              >
                {amount}
              </span>
            ))}
        </div>
      </div>
      <p className="mcf-help">Торкніться скарбу або натисніть 1–4. Оминайте бомби й каміння.</p>
      <span className="sr-only" role="status">
        {announcement && (
          <span key={announcement.drop.id}>
            {announcement.title} {announcement.amount}
          </span>
        )}
      </span>
    </section>
  );
}
