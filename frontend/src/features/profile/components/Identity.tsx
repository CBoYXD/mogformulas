import { useState } from 'react';
import { Download, Settings2 } from 'lucide-react';
import type { PlayerProfile } from '../../../types/curriculum';
import { TITLES, type Appearance } from '../engine/appearance';
import { Avatar } from './Avatar';
import type { Prize } from '../../collection/engine/album';
import { downloadCard } from '../services/shareCard';

interface Props {
  profile: PlayerProfile;
  style: Appearance;
  counts: number[];
  pins: Prize[];
  onAccount: () => void;
}

export function Identity({ profile, style, counts, pins, onAccount }: Props) {
  const [status, setStatus] = useState<'ready' | 'exporting' | 'failed'>('ready');
  const title = style.title === 'silent' ? '' : TITLES[style.title];
  const total = counts.reduce((n, other) => n + other, 0);
  const rating = profile.isAuthenticated ? profile.onlineRatingPoints : undefined;
  const save = async () => {
    setStatus('exporting');
    try {
      await downloadCard({
        callsign: profile.callsign,
        title,
        counts,
        accent: style.accent,
        avatar: style.avatar,
        favorites: pins.map((pin) => pin.name),
        rating,
      });
      setStatus('ready');
    } catch {
      setStatus('failed');
    }
  };
  return (
    <section className="mf-identity" aria-label="Картка гравця">
      <div className="mf-orbits" aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
          <i key={i} style={{ transform: 'rotate(' + i * 30 + 'deg)' }} />
        ))}
      </div>
      <div className="mf-person">
        <Avatar avatar={style.avatar} frame={style.frame} />
        <div>
          <h1 className="ui-title ui-page-title">{profile.callsign}</h1>
          {title && <p>{title}</p>}
        </div>
      </div>
      <dl>
        <div>
          <dt>Картки</dt>
          <dd>
            {total - counts[0]} <small>з {total}</small>
          </dd>
        </div>
        <div>
          <dt>Легенда</dt>
          <dd>
            {counts[5]} <small>з {total}</small>
          </dd>
        </div>
        <div>
          <dt>Рейтинг</dt>
          <dd>{rating ?? '—'}</dd>
        </div>
      </dl>
      <div className="mf-buttons">
        <button
          type="button"
          className="ui-btn ui-btn-primary"
          onClick={save}
          disabled={status === 'exporting'}
        >
          <Download size={16} />
          Завантажити PNG
        </button>
        <button type="button" className="ui-btn ui-btn-secondary" onClick={onAccount}>
          <Settings2 size={16} />
          Акаунт
        </button>
      </div>
      {status === 'failed' && <p role="alert">Браузер не створив зображення. Спробуйте ще раз.</p>}
    </section>
  );
}
