import { useId, type KeyboardEvent } from 'react';
import { ArrowRight, ChevronRight, Gamepad2, ListChecks } from 'lucide-react';
import { useKyivDay } from '../../hooks/useKyivDay';
import { STUDY_CARDS } from '../../data/curatedCatalog';
import { scoreLabel } from '../../engine/games/engine';
import { DAILY_LENGTH, type GameProgress } from '../../engine/games/records';
import { LABS } from '../../engine/games/experiments';
import { modes } from '../../features/practice/modes';
import { isPracticeMode } from '../../features/practice/types';
import { PracticeMark } from '../../features/practice/components/PracticeMark';
import { Illustration } from './Illustrations';
import { MarathonArt } from './TrainingArt';
import { TITLES } from './PlayFrame';
import type { TrainingMode } from './GamesView';
import './trainingHub.css';

const tabs = [
  { id: 'study', label: 'Вправи', icon: ListChecks },
  { id: 'arcade', label: 'Аркада', icon: Gamepad2 },
] as const;
type Category = (typeof tabs)[number]['id'];

export function categoryOf(mode?: TrainingMode): Category {
  return !mode || mode === 'classic' || isPracticeMode(mode) ? 'study' : 'arcade';
}

interface HubProps {
  category: Category;
  onCategory: (category: Category) => void;
  progress: GameProgress;
  onChoose: (mode: TrainingMode) => void;
  onPuzzle?: (formulaId: string) => void;
}

function dailyPuzzleCard(day: string) {
  const hard = STUDY_CARDS.filter((f) => f.difficulty >= 2);
  const pool = hard.length > 0 ? hard : STUDY_CARDS;
  let hash = 2166136261;
  for (let i = 0; i < day.length; i += 1) {
    hash ^= day.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return pool[Math.abs(hash) % pool.length];
}

function Exercises({ onChoose, onPuzzle }: HubProps) {
  const today = useKyivDay();
  const puzzle = dailyPuzzleCard(today);
  return (
    <>
      <div className="th-featured">
        <button
          type="button"
          className="th-hero th-classic"
          data-mode="classic"
          onClick={() => onChoose('classic')}
        >
          <span className="th-lead">
            <span className="th-label">Без таймера</span>
            <strong>Класика</strong>
            <span>Повторюйте формули у власному темпі.</span>
            <span className="th-link">
              Обрати теми <ArrowRight size={16} />
            </span>
          </span>
          <span className="th-cover">
            <Illustration mode="classic" />
          </span>
        </button>
        {onPuzzle && puzzle && (
          <button
            type="button"
            className="th-hero th-memory"
            data-testid="daily-puzzle-card"
            onClick={() => onPuzzle(puzzle.id)}
          >
            <span className="th-lead">
              <span className="th-label">Задача дня</span>
              <strong>{puzzle.title}</strong>
              <span>Складна формула на сьогодні · перевірте себе з пам’яті.</span>
              <span className="th-link">
                Розв’язати <ArrowRight size={16} />
              </span>
            </span>
            <span className="th-cover flex items-center justify-center" aria-hidden="true">
              <svg viewBox="0 0 120 120" className="h-24 w-24 text-mark opacity-60" fill="none">
                <circle cx="60" cy="60" r="44" stroke="currentColor" strokeWidth="1.4" strokeDasharray="3 4" />
                <path d="M22 60H98M60 22V98" stroke="currentColor" strokeWidth="1.2" opacity="0.5" />
                <path
                  d="M28 84C42 82 52 44 60 44C68 44 78 76 92 34"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <circle cx="60" cy="44" r="3.5" fill="currentColor" />
              </svg>
            </span>
          </button>
        )}
      </div>
      <div className="th-skills">
        {(
          [
            ['Відтворення', ['missing', 'builder', 'reverse']],
            ['Уважність', ['truth', 'pairs', 'twins']],
          ] as const
        ).map(([title, ids]) => (
          <section key={title}>
            <h2 className="ui-heading">{title}</h2>
            <div className="th-list">
              {ids.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  data-mode={mode}
                  data-practice={mode}
                  onClick={() => onChoose(mode)}
                >
                  <PracticeMark mode={mode} />
                  <span>
                    <strong>{modes[mode].title}</strong>
                    <span>{modes[mode].summary}</span>
                  </span>
                  <ChevronRight size={18} />
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
      <button
        type="button"
        data-mode="marathon"
        className="th-marathon"
        onClick={() => onChoose('marathon')}
      >
        <span>
          <strong>{modes.marathon.title}</strong>
          <span>{modes.marathon.summary}</span>
        </span>
        <MarathonArt />
        <ArrowRight size={20} />
      </button>
    </>
  );
}

function Arcade({ progress, onChoose }: HubProps) {
  const today = useKyivDay();
  const played = progress.daily?.date === today ? progress.daily : null;
  const options = {
    blitz: '60 секунд',
    survival: '3 життя',
    lab: Object.keys(LABS).length + ' дослідів',
    reactor: '6 модулів',
  };
  return (
    <>
      <div className="th-featured">
        <button
          type="button"
          className="th-hero th-daily"
          data-mode="daily"
          onClick={() => onChoose('daily')}
        >
          <span className="th-lead">
            <span className="th-label">{played ? 'Перша спроба' : 'Сьогодні'}</span>
            <strong>Виклик дня</strong>
            <span>
              {played
                ? played.correct + ' / ' + DAILY_LENGTH
                : '5 завдань із математики та 5 із фізики'}
            </span>
            <span className="th-link">
              {played ? 'Повторити' : 'Прийняти виклик'} <ArrowRight size={16} />
            </span>
          </span>
          <span className="th-calendar" aria-hidden="true">
            {today.slice(-2)}
          </span>
        </button>
      </div>
      <div className="th-arcades">
        {(['blitz', 'survival', 'lab', 'reactor'] as const).map((mode) => (
          <button key={mode} data-mode={mode} type="button" onClick={() => onChoose(mode)}>
            <span className="mg-poster">
              <Illustration mode={mode} />
            </span>
            <span>
              <strong>{TITLES[mode]}</strong>
              <span>
                {progress[mode] ? 'Рекорд · ' + scoreLabel(mode, progress[mode]) : options[mode]}
              </span>
            </span>
            <ArrowRight size={18} />
          </button>
        ))}
      </div>
    </>
  );
}

export function TrainingHub(props: HubProps) {
  const id = useId();
  const { category, onCategory } = props;
  function switchTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (typeof next !== 'number') return;
    event.preventDefault();
    onCategory(tabs[next].id);
    document.getElementById(id + tabs[next].id)?.focus();
  }
  return (
    <div className="th-hub">
      <header>
        <h1 className="ui-title ui-page-title">Тренування</h1>
        <div className="th-tabs" role="tablist" aria-label="Категорії тренувань">
          {tabs.map(({ id: group, label, icon: Icon }, i) => (
            <button
              type="button"
              key={group}
              id={id + group}
              role="tab"
              tabIndex={category === group ? 0 : -1}
              aria-selected={category === group}
              aria-controls={id + group + '-panel'}
              onClick={() => onCategory(group)}
              onKeyDown={(e) => switchTab(e, i)}
            >
              <Icon size={18} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      </header>
      {tabs.map(({ id: group }) => {
        const Panel = { study: Exercises, arcade: Arcade }[group];
        return (
          <section
            key={group}
            role="tabpanel"
            hidden={category !== group}
            id={id + group + '-panel'}
            aria-labelledby={id + group}
          >
            <Panel {...props} />
          </section>
        );
      })}
    </div>
  );
}
