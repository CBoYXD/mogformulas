import { Check, Coins } from 'lucide-react';
import { FitFormula } from '../FitFormula';
import { CORE_FORMULA_MAP } from '../../data/curatedCatalog';
import { soundEngine } from '../../services/sound';
import {
  BADGE_IDS,
  BADGES,
  CHESTS,
  SKINS,
  type GameProgress,
  type Reward,
} from '../../engine/games/rewards';
import { Illustration } from './Illustrations';

export function TreasureShop({
  progress,
  grant,
}: {
  progress: GameProgress;
  grant: (reward: Reward) => void;
}) {
  return (
    <section className="mg-skins">
      <header className="mg-topline">
        <h2 className="ui-heading">Мої скрині</h2>
        <span className="mg-inline text-mark">
          <Coins size={18} />
          {progress.gold}
        </span>
      </header>
      <div className="mg-skin-grid">
        {SKINS.map((id) => {
          const owned = progress.owned.includes(id);
          const using = progress.skin === id;
          const item = CHESTS[id];
          return (
            <article key={id}>
              <div className="mg-poster">
                <Illustration mode="treasure" skin={id} badge={progress.badge} />
              </div>
              <h3>{item.title}</h3>
              <button
                type="button"
                className="ui-choice"
                aria-pressed={using}
                aria-label={
                  (using ? 'Обрано' : owned ? 'Обрати' : 'Купити за ' + item.price + ' монет') +
                  ' · ' +
                  item.title
                }
                onClick={() => {
                  grant({ type: 'skin', skin: id });
                  soundEngine.playCoinPickup();
                }}
                disabled={using || (!owned && progress.gold < item.price)}
              >
                {using ? (
                  <>
                    <Check size={15} />
                    Обрано
                  </>
                ) : owned ? (
                  'Обрати'
                ) : (
                  <>
                    Купити <Coins size={15} />
                    {item.price}
                  </>
                )}
              </button>
            </article>
          );
        })}
      </div>
      <h3 className="ui-heading mt-6">Математичні медальйони</h3>
      <p className="text-sm text-ink-2 mt-1 mb-3">
        Прикрасьте замок будь-якої скрині. Відзнаки не змінюють рахунок.
      </p>
      <div className="mg-skin-grid mg-badges">
        {BADGE_IDS.map((id) => {
          const item = BADGES[id];
          const using = progress.badge === id;
          const owned = progress.badges.includes(id);
          return (
            <article key={id}>
              <span aria-hidden="true" className="mg-badge">
                {item.mark}
              </span>
              <h3>{item.title}</h3>
              <FitFormula latex={CORE_FORMULA_MAP[item.formula].latex} displayMode />
              <button
                type="button"
                className="ui-choice"
                aria-pressed={using}
                aria-label={
                  (using ? 'Зняти' : owned ? 'Обрати' : 'Купити за ' + item.price + ' монет') +
                  ' · ' +
                  item.title
                }
                disabled={!owned && progress.gold < item.price}
                onClick={() => {
                  grant({ type: 'badge', badge: id });
                  soundEngine.playCoinPickup();
                }}
              >
                {using ? (
                  'Зняти'
                ) : owned ? (
                  'Обрати'
                ) : (
                  <>
                    Купити <Coins size={15} />
                    {item.price}
                  </>
                )}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
