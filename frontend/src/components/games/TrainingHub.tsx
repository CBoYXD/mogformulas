import { useId, type KeyboardEvent } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  Coins,
  Gamepad2,
  Ghost,
  Medal,
  Settings2,
  Swords,
  Timer,
  Users,
} from 'lucide-react';
import { STUDY_CARDS } from '../../data/curatedCatalog';
import { useKyivDay } from '../../hooks/useKyivDay';
import { scoreLabel } from '../../engine/games/engine';
import { DAILY_LENGTH, type GameProgress } from '../../engine/games/rewards';
import { LABS } from '../../engine/games/experiments';
import { modes } from '../../features/practice/modes';
import { isPracticeMode } from '../../features/practice/types';
import { PracticeMark } from '../../features/practice/components/PracticeMark';
import { Illustration } from './Illustrations';
import { DuelArt, MarathonArt, PassportArt } from './TrainingArt';
import { TITLES } from './PlayFrame';
import type { GamesViewProps, TrainingMode } from './GamesView';
import './trainingHub.css';

const tabs = [
  { id: 'study', label: 'Навчання', icon: BookOpen },
  { id: 'arcade', label: 'Аркада', icon: Gamepad2 },
  { id: 'compete', label: 'Змагання', icon: Swords },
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
  actions: GamesViewProps;
}

function Learning({ onChoose, actions }: HubProps) {
  const { onExplore, srs } = actions;
  const seen = STUDY_CARDS.filter((f) => srs?.[f.id]?.lastReviewedAt).length;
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
        {onExplore && (
          <button type="button" className="th-hero th-memory" onClick={() => onExplore('memory')}>
            <span className="th-lead">
              <span className="th-label">Моя пам’ять</span>
              <strong>Паспорти формул</strong>
              <span>
                Вивчали {seen} із {STUDY_CARDS.length}
              </span>
              <span className="th-link">
                Карта знань <ArrowRight size={16} />
              </span>
            </span>
            <span className="th-cover">
              <PassportArt />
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

function Arcade({ progress, onChoose, actions }: HubProps) {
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
          className="th-hero th-vault"
          data-mode="treasure"
          onClick={() => onChoose('treasure')}
        >
          <span className="th-lead">
            <span className="th-label">
              <Coins size={16} /> {progress.gold}
            </span>
            <strong>Скарбничка</strong>
            <span>Три правильні відповіді відкривають збір скарбів.</span>
            <span className="th-link">
              До скрині <ArrowRight size={16} />
            </span>
          </span>
          <span className="th-cover">
            <Illustration mode="treasure" skin={progress.skin} badge={progress.badge} />
          </span>
        </button>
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
      {actions.onExplore && (
        <button
          className="th-collection"
          type="button"
          onClick={() => actions.onExplore?.('collection')}
        >
          <Medal size={24} />
          <span>
            <strong>Моя колекція</strong>
            <span>Картки, артефакти та відзнаки</span>
          </span>
          <ChevronRight size={18} />
        </button>
      )}
    </>
  );
}

const links = [
  ['friends', 'Друзі', 'Порівняйте знання та історію зустрічей.', Users],
  ['season', 'Сезон', 'Перегляньте ліги й своє місце.', Medal],
  ['ghost', 'Привид суперника', 'Наздоженіть записаний результат друга.', Ghost],
  ['room', 'Власна кімната', 'Виберіть формули, раунди та час.', Settings2],
] as const;

function Competition({ actions: { onDuels, onRanked, onExplore } }: HubProps) {
  return (
    <>
      <div className="th-featured">
        <button type="button" className="th-hero th-duel" onClick={onDuels}>
          <span className="th-lead">
            <span className="th-label">Онлайн</span>
            <strong>Дуелі</strong>
            <span>Зіграйте з другом або знайдіть суперника.</span>
            <span className="th-link">
              До дуелей <ArrowRight size={16} />
            </span>
          </span>
          <span className="th-cover">
            <DuelArt />
          </span>
        </button>
        {onRanked && (
          <button type="button" className="th-hero th-ranked" onClick={onRanked}>
            <span className="th-lead">
              <span className="th-label">60 секунд</span>
              <strong>Рейтингова хвилина</strong>
              <span>Одна спроба щодня.</span>
              <span className="th-link">
                До таблиці <ArrowRight size={16} />
              </span>
            </span>
            <Timer className="th-watch" strokeWidth={1} />
          </button>
        )}
      </div>
      {onExplore && (
        <div className="th-list th-links">
          {links.map(([page, label, hint, Icon]) => (
            <button type="button" key={page} onClick={() => onExplore(page)}>
              <span className="th-symbol">
                <Icon size={25} />
              </span>
              <span>
                <strong>{label}</strong>
                <span>{hint}</span>
              </span>
              <ChevronRight size={18} />
            </button>
          ))}
        </div>
      )}
    </>
  );
}

export function TrainingHub(props: HubProps) {
  const id = useId();
  const { category, onCategory } = props;
  function switchTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = { ArrowLeft: (index + 2) % 3, ArrowRight: (index + 1) % 3, Home: 0, End: 2 }[
      event.key
    ];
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
        const Panel = { study: Learning, arcade: Arcade, compete: Competition }[group];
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
