import { useState } from 'react';
import { Download, Settings2 } from 'lucide-react';
import type { PlayerProfile } from '../../../types/curriculum';
import { MONOGRAM, TITLES, type Appearance } from '../engine/appearance';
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

function Emblem({ avatar }: { avatar: Appearance['avatar'] }) {
  return (
    <svg className="mf-emblem" aria-hidden="true" viewBox="-110 -110 220 220" fill="none">
      <circle r="104" stroke="currentColor" strokeDasharray="1 5" opacity=".6" />
      <g className="mf-orbits">
        {Array.from({ length: 7 }, (_, i) => (
          <g key={i} transform={`rotate(${((i + 1) * 180) / 7})`}>
            <ellipse rx="91" ry="42" stroke="currentColor" opacity={i % 2 ? 0.48 : 0.75} />
            <circle cx="91" r={i % 2 ? 2.1 : 3.45} fill="currentColor" />
          </g>
        ))}
      </g>
      <circle r="32" fill="var(--ui-well)" stroke="currentColor" strokeOpacity=".35" />
      <text
        textAnchor="middle"
        fontSize="42"
        fontFamily="Georgia,serif"
        fill="currentColor"
        y="14"
        key={avatar}
      >
        {MONOGRAM[avatar]}
      </text>
    </svg>
  );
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
      <Emblem avatar={style.avatar} />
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
          className="ui-btn ui-btn-gold"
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
