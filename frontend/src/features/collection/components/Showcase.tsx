import { Pin, PinOff, Plus } from 'lucide-react';
import { SHOWCASE_SIZE } from '../../profile/engine/appearance';
import type { Prize } from '../engine/album';

export interface PinProps {
  pins: Prize[];
  pin: (id: string) => void;
}
export function PinButton({ item, pins, pin }: PinProps & { item: Prize }) {
  if (!item.open) return null;
  const active = pins.some((p) => p.id === item.id);
  const full = !active && pins.length >= SHOWCASE_SIZE;
  const Icon = active ? PinOff : Pin;
  const label = active ? 'Зняти з вітрини' : full ? 'Звільніть місце на вітрині' : 'На вітрину';
  return (
    <button
      type="button"
      className="al-pin"
      aria-pressed={active}
      aria-label={label + ' · ' + item.name}
      disabled={full}
      title={label}
      onClick={() => pin(item.id)}
    >
      <Icon size={16} />
      {label}
    </button>
  );
}

export function Showcase({
  pins,
  open,
  remove,
}: {
  pins: Prize[];
  open?: () => void;
  remove?: (id: string) => void;
}) {
  return (
    <div className="al-showcase">
      {Array.from({ length: SHOWCASE_SIZE }, (_, index) => {
        const item = pins[index];
        return item ? (
          <div className="al-favorite" key={item.id}>
            <span className="al-seal" aria-hidden="true">
              {item.mark}
            </span>
            <span title={item.name}>{item.name}</span>
            {remove && (
              <button
                type="button"
                aria-label={'Прибрати · ' + item.name}
                className="ui-icon-btn"
                onClick={() => remove(item.id)}
              >
                <PinOff size={16} />
              </button>
            )}
          </div>
        ) : open ? (
          <button type="button" key={index} className="al-add" onClick={open}>
            <Plus size={16} />
            Обрати нагороду
          </button>
        ) : (
          <div key={index} className="al-empty">
            Місце {index + 1}
          </div>
        );
      })}
    </div>
  );
}
