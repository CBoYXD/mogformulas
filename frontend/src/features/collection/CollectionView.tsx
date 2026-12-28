import { useState } from 'react';
import { CourseSketch } from '../../components/courses/CourseSketch';
import { ArrowUpRight, Sparkle } from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';
import { useCollection } from './hooks/useCollection';
import { Showcase } from './components/Showcase';
import { Artifacts } from './components/Artifacts';
import { CardShelf } from './components/CardShelf';
import '../memory/stages.css';
import './album.css';

interface Props {
  open: (id: string) => void;
  profile: () => void;
  play: () => void;
}
function CollectionArt() {
  return (
    <div className="al-fan" aria-hidden="true">
      {(
        [
          ['alg-trig-adv', 'α'],
          ['geo-stereo-poly', 'V'],
          ['phy-rel-q', 'λ'],
        ] as const
      ).map(([topic, symbol]) => (
        <span key={topic}>
          <b>{symbol}</b>
          <CourseSketch topic={topic} />
          <Sparkle size={14} fill="currentColor" />
        </span>
      ))}
    </div>
  );
}
export default function CollectionView({ open, profile, play }: Props) {
  const { appearanceSaved, earnedLaurel } = usePlayer();
  const { items, pin, pins } = useCollection();
  const [cards, showCards] = useState(true);
  return (
    <main className="ui-sheet al-view">
      <header className="al-cover">
        <div>
          <p className="ui-label">Колекція формул</p>
          <h1 className="ui-title ui-page-title">Моя колекція</h1>
          <p className="al-caption">
            Карток відкрито ·{' '}
            <b>
              {items.opened.length} з {items.cards.length}
            </b>
          </p>
          <div className="al-unlocked" aria-hidden="true">
            <span style={{ width: (items.opened.length * 100) / items.cards.length + '%' }} />
          </div>
          <p>
            Дайте правильну відповідь без підказок, щоб отримати картку. Вищий рівень майстерності
            змінює її оформлення.
          </p>
          <div className="al-buttons">
            <button type="button" className="ui-btn ui-btn-gold" onClick={play}>
              До дуелей <ArrowUpRight size={16} />
            </button>
            <button type="button" className="ui-btn ui-btn-secondary" onClick={profile}>
              Мій профіль
            </button>
          </div>
        </div>
        <CollectionArt />
      </header>
      {!appearanceSaved && <p role="alert">Браузер не зберігає зміни вітрини.</p>}
      <section className="al-group">
        <div className="al-line">
          <h2>Вітрина у профілі</h2>
          <span>{pins.length} / 3</span>
        </div>
        <Showcase pins={pins} remove={pin} />
        <p className="al-tip">
          {earnedLaurel
            ? 'Відкрито оформлення «Лавр» для профілю. Увімкніть його в налаштуваннях профілю.'
            : 'Пройдіть марафон цілої теми без помилок, щоб відкрити лаврову рамку для профілю.'}
        </p>
      </section>
      <div className="al-mode">
        <button type="button" aria-pressed={cards} onClick={() => showCards(true)}>
          Картки формул
        </button>
        <button type="button" aria-pressed={!cards} onClick={() => showCards(false)}>
          Артефакти та відзнаки
        </button>
      </div>
      {cards ? (
        <CardShelf items={items} open={open} pins={pins} pin={pin} />
      ) : (
        <Artifacts items={items} pins={pins} pin={pin} />
      )}
    </main>
  );
}
