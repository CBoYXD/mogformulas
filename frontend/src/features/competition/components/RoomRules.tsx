import { useState } from 'react';
import { Clock3, Layers3 } from 'lucide-react';
import type { RoomCatalog } from '../../../types/competition';
import type { RoomSettings } from '../../../types/battle';
import { roomError } from '../engine/rooms';

interface Props {
  catalog: RoomCatalog;
  live: boolean;
  target:
    | { kind: 'custom'; formulaIds: string[] }
    | { kind: 'weakness'; friendId: string; commonCount: number };
  create: (settings: RoomSettings) => void;
}

export function RoomRules({ catalog, target, live, create }: Props) {
  const [seconds, setSeconds] = useState('15');
  const [requested, setRounds] = useState<string>();
  const count = target.kind === 'custom' ? target.formulaIds.length : target.commonCount;
  const max = Math.min(catalog.maxRounds, count);
  const rounds = requested ?? String(Math.max(1, Math.min(max, 8)));
  const time = { seconds: Number(seconds), rounds: Number(rounds) };
  const settings: RoomSettings =
    target.kind === 'custom'
      ? { ...target, ...time }
      : { kind: 'weakness', friendId: target.friendId, ...time };
  const warning = roomError(settings, catalog, count);
  return (
    <form
      noValidate
      className="cp-stack"
      onSubmit={(event) => {
        event.preventDefault();
        if (live && !warning) create(settings);
      }}
    >
      <div className="cp-grid">
        <label>
          <span>
            <Layers3 size={15} />
            Раунди
          </span>
          <input
            className="ui-input"
            type="number"
            inputMode="numeric"
            min={1}
            max={Math.max(1, max)}
            value={rounds}
            onChange={(event) => setRounds(event.target.value)}
          />
        </label>
        <label>
          <span>
            <Clock3 size={15} />
            Секунд на раунд
          </span>
          <input
            className="ui-input"
            type="number"
            inputMode="numeric"
            min={catalog.minSeconds}
            max={catalog.maxSeconds}
            value={seconds}
            onChange={(event) => setSeconds(event.target.value)}
          />
        </label>
      </div>
      <p className="cp-note">
        До {catalog.maxRounds} раундів по {catalog.minSeconds}–{catalog.maxSeconds} с.{' '}
        {target.kind === 'custom' && count > time.rounds && time.rounds > 0
          ? 'Із ' + count + ' обраних формул сервер випадково вибере ' + time.rounds + '.'
          : 'Одна формула на раунд, без повторів.'}
      </p>
      {warning && (
        <p className="cp-note" role="status">
          {warning}
        </p>
      )}
      <button type="submit" className="ui-btn ui-btn-gold" disabled={!live || !!warning}>
        {target.kind === 'custom' ? 'Створити власну кімнату' : 'Створити дуель на слабких місцях'}
      </button>
      <p className="cp-note">Поділіться кодом із другом. Цей матч не змінює ELO.</p>
    </form>
  );
}
