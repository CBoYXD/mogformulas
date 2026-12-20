import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Illustration } from '../../components/games/Illustrations';
import { CHESTS } from '../../engine/games/rewards';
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
export default function CollectionView({ open, profile, play }: Props) {
  const { appearanceSaved, earnedLaurel } = usePlayer();
  const { items, pin, pins, games } = useCollection();
  const [cards, showCards] = useState(true);
  return (
    <main className="ui-sheet al-view">
      <header className="al-cover">
        <div>
          <p className="ui-label">Скарбничка · {games.gold} монет</p>
          <h1 className="ui-title ui-page-title">Моя колекція</h1>
          <p className="al-caption">
            Карток відкрито ·{' '}
            <b>
              {items.opened.length} з {items.cards.length}
            </b>
          </p>
          <p>
            Дайте правильну відповідь без підказок, щоб отримати картку. Вищий рівень майстерності
            змінює її оформлення.
          </p>
          <div className="al-buttons">
            <button type="button" className="ui-btn ui-btn-gold" onClick={play}>
              До Скарбнички <ArrowUpRight size={16} />
            </button>
            <button type="button" className="ui-btn ui-btn-secondary" onClick={profile}>
              Мій профіль
            </button>
          </div>
        </div>
        <div className="al-chest">
          <Illustration mode="treasure" skin={games.skin} badge={games.badge} />
          <span>Скриня «{CHESTS[games.skin].title}»</span>
        </div>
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
            ? 'Відкрито оформлення «Лавр» для профілю та скрині. Увімкніть його в налаштуваннях профілю.'
            : 'Пройдіть марафон цілої теми без помилок, щоб відкрити лаврову рамку та оздоблення скрині.'}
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
