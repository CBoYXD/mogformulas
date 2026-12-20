import { CalendarDays, Coins, Play, Swords, Trophy } from 'lucide-react';
import { scoreLabel, LEVELS, type GameMode } from '../../engine/games/engine';
import { useKyivDay } from '../../hooks/useKyivDay';
import { DAILY_LENGTH, POINTS_PER_COIN } from '../../engine/games/rewards';
import { treasureDeckSize } from '../../engine/games/treasure';
import { LABS } from '../../engine/games/experiments';
import { Illustration } from './Illustrations';
import { LootLegend } from './Catch';
import { Laboratory } from './Laboratory';
import { TreasureGame } from './TreasureGame';
import { TreasureShop } from './TreasureShop';
import { PlayFrame } from './PlayFrame';
import { Quiz, ShareResult } from './Quiz';
import { Reactor } from './Reactor';
import { useArcadeRun, type Library, type GameSetup } from './useGameSetup';
import type { Wallet } from './useWallet';
import type { GamesViewProps } from './GamesView';
import type { ModeDifficulty } from '../../types/curriculum';

const details: Record<GameMode, [string, string]> = {
  classic: [
    'Повторіть формули у власному темпі.',
    'Вибирайте відповіді, складайте формули й знаходьте помилки. Без таймера, бонусів і мініігор.',
  ],
  blitz: [
    'Дайте якомога більше відповідей за хвилину.',
    'Доповнюйте формули. За першу правильну відповідь отримаєте 100 балів, за кожну наступну поспіль — ще на 25 більше, до 300. Помилка перериває серію.',
  ],
  survival: [
    'Збережіть три життя в нескінченній серії.',
    'Помилка або вичерпаний час коштує життя. Кожні 5 завдань обирайте підсилення. Часу ставатиме менше, а кожне 10-те завдання дає втричі більше балів.',
  ],
  lab: [
    'Дослідіть кути, рух, світло й об’єм.',
    'Налаштуйте параметри й запустіть дослід. Порівняйте показник із ціллю. Вибрати інший дослід можна будь-коли.',
  ],
  reactor: [
    'Розрахуйте параметри електричного кола.',
    'Стабілізуйте 6 модулів. Правильний розрахунок охолоджує реактор, помилка нагріває. За температури 100 °C спрацює аварійне вимкнення.',
  ],
  treasure: [
    'За три правильні відповіді відкрийте збір скарбів.',
    'За 2 хвилини зберіть якомога більше балів. Кожні 3 правильні відповіді відкривають збір на 10 секунд. Помилки не забирають кристалів.',
  ],
  daily: [
    'Десять завдань для всіх.',
    'П’ять запитань із математики й п’ять із фізики. Можете грати повторно, зберігається лише перший завершений результат. Новий набір щодня опівночі за Києвом.',
  ],
};

interface Props {
  mode: GameMode;
  setup: GameSetup;
  wallet: Wallet;
  actions: GamesViewProps;
  onExit: () => void;
}

export function GameLobby({ mode, setup, wallet, actions, onExit }: Props) {
  const { onReview, onCourse, onAsk, onRecord, onRanked, onTreasureDuel } = actions;
  const { progress, grant } = wallet;
  const { run, runId, start, cards } = useArcadeRun(mode, setup, wallet, actions);
  const day = useKyivDay();
  const runProps = { onExit, onRecord, grant, onReplay: () => start() };
  if (run && mode !== 'classic') {
    if (mode === 'lab') return <Laboratory key={runId} {...run} {...runProps} />;
    if (mode === 'reactor') return <Reactor key={runId} {...run} {...runProps} />;
    if (mode === 'treasure')
      return (
        <TreasureGame
          key={runId}
          {...run}
          {...runProps}
          onReplay={start}
          onReview={onReview}
          onCourse={onCourse}
          onAsk={onAsk}
        />
      );
    return <Quiz key={runId} mode={mode} {...run} {...runProps} />;
  }
  const { level, setLevel, library, setLibrary, topic, setTopic, topics, libraries } = setup;
  const size = mode === 'treasure' ? treasureDeckSize(cards) : cards.length;
  const daily = progress.daily?.date === day ? progress.daily : null;
  const usesTopics =
    mode === 'blitz' || mode === 'survival' || mode === 'treasure' || mode === 'classic';
  return (
    <PlayFrame mode={mode} onExit={onExit}>
      <div className="mg-setup ui-panel">
        <div className="mg-guide">
          <div className="mg-poster">
            {mode === 'daily' ? (
              <CalendarDays size={90} strokeWidth={1.2} />
            ) : (
              <Illustration mode={mode} skin={progress.skin} badge={progress.badge} />
            )}
          </div>
          <h2 className="ui-title">{mode === 'treasure' ? 'Ловіть скарби' : details[mode][0]}</h2>
          <p>{details[mode][1]}</p>
          {mode === 'treasure' && <LootLegend />}
        </div>
        <div className="mg-settings">
          {usesTopics && (
            <>
              <label>
                Формули
                <select
                  className="ui-input"
                  value={library}
                  onChange={(e) => {
                    setLibrary(e.target.value as Library);
                    setTopic('');
                  }}
                >
                  {libraries.map(([value, label]) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Тема
                <select
                  className="ui-input"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                >
                  <option value="">Усі теми набору</option>
                  {topics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {mode !== 'classic' && mode !== 'lab' && mode !== 'daily' && (
            <fieldset>
              <legend>Складність</legend>
              <div className="ui-segment-track">
                {(Object.keys(LEVELS) as ModeDifficulty[]).map((l) => (
                  <button
                    className="ui-choice"
                    type="button"
                    key={l}
                    aria-pressed={l === level}
                    onClick={() => setLevel(l)}
                  >
                    {LEVELS[l]}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {usesTopics && <p className="ui-label">Формул у наборі — {size}</p>}
          {mode === 'treasure' && (
            <p className="vault-rules">
              Повторюються лише помилки — один раз, щонайменше через 3 інші завдання.
              {size < 12 && ' Коли завдання закінчаться, гра завершиться раніше.'}
            </p>
          )}
          {mode === 'lab' && <p>{Object.values(LABS).join(' · ')}</p>}
          {mode === 'daily' && (
            <p className="mg-inline text-mark">
              <CalendarDays size={20} />
              {day.split('-').reverse().join('.')}
              {daily && ' · ' + daily.correct + ' / ' + DAILY_LENGTH}
            </p>
          )}
          {mode === 'reactor' && <p>Закон Ома, електрична потужність, опір і робота струму.</p>}
          {mode !== 'daily' && mode !== 'classic' && progress[mode] > 0 && (
            <p className="mg-inline text-mark">
              <Trophy size={17} />
              Рекорд · {scoreLabel(mode, progress[mode])}
            </p>
          )}
          {mode === 'daily' && daily && (
            <p className="mg-marks">
              {daily.marks.map((hit, i) => (
                <span key={i} data-hit={hit}>
                  {hit ? '✓' : '×'}
                </span>
              ))}
            </p>
          )}
          {mode === 'daily' && daily && <ShareResult result={daily} />}
          <button type="button" className="ui-btn ui-btn-gold" onClick={() => start()}>
            <Play size={16} fill="currentColor" />
            {mode === 'lab'
              ? 'До дослідів'
              : mode === 'daily' && daily
                ? 'Повторити виклик'
                : 'Розпочати'}
          </button>
          {mode === 'blitz' && onRanked && (
            <button className="ui-btn ui-btn-secondary" type="button" onClick={onRanked}>
              <Trophy size={16} />
              Рейтингова хвилина
            </button>
          )}
          {mode === 'treasure' && onTreasureDuel && (
            <button className="ui-btn ui-btn-secondary" type="button" onClick={onTreasureDuel}>
              <Swords size={17} />
              Зіграти вдвох
            </button>
          )}
        </div>
      </div>
      {mode === 'treasure' && (
        <>
          <p className="vault-exchange">
            <Coins size={17} /> За кожні {POINTS_PER_COIN} балів наприкінці гри ви отримуєте монету
            для покупки скринь і медальйонів.
          </p>
          <TreasureShop progress={progress} grant={grant} />
        </>
      )}
    </PlayFrame>
  );
}
