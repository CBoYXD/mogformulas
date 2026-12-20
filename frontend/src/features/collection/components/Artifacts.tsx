import { LockKeyhole, Sparkles } from 'lucide-react';
import { FitFormula } from '../../../components/FitFormula';
import type { Album, Prize } from '../engine/album';
import { PinButton, type PinProps } from './Showcase';

function AwardList({ title, prizes, ...actions }: { title: string; prizes: Prize[] } & PinProps) {
  if (!prizes.length) return null;
  return (
    <section className="al-group">
      <h2>{title}</h2>
      <div className="al-awards">
        {prizes.map((prize, i) => (
          <article className="al-award" data-locked={!prize.open} key={prize.id}>
            <div className="al-seal">{prize.open ? prize.mark : <LockKeyhole size={18} />}</div>
            <div>
              <h3>{prize.open ? prize.name : 'Таємниця №' + (i + 1)}</h3>
              <p>
                {prize.open ? prize.description : 'Продовжуйте тренування, щоб розкрити секрет.'}
              </p>
              <PinButton item={prize} {...actions} />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function Artifacts({ items, ...actions }: { items: Album } & PinProps) {
  return (
    <>
      <section className="al-group">
        <div className="al-line">
          <h2>Артефакти</h2>
          <span>
            {items.artifacts.filter((a) => a.open).length} / {items.artifacts.length}
          </span>
        </div>
        <div className="al-relics">
          {items.artifacts.map((item) => (
            <article key={item.id} className="al-relic" data-locked={!item.open}>
              <div className="al-coin" aria-hidden="true">
                <strong>{item.mark}</strong>
                <span />
              </div>
              <h3>{item.name}</h3>
              <div className="al-sign">
                <FitFormula latex={item.equation} displayMode />
              </div>
              <p>{item.description}</p>
              <div className="al-line">
                {item.open ? (
                  <>
                    <Sparkles size={18} />
                    <PinButton item={item} {...actions} />
                  </>
                ) : (
                  <>
                    <progress aria-label={item.name} value={item.progress} max={item.target} />
                    <b>
                      {item.progress}/{item.target}
                    </b>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
      <AwardList title="Секретні досягнення" prizes={items.surprises} {...actions} />
      <AwardList title="Бездоганні теми" prizes={items.honors} {...actions} />
      <AwardList title="Медальйони зі Скарбнички" prizes={items.medals} {...actions} />
    </>
  );
}
