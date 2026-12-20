import { Atom, Compass, Eclipse, Orbit, Triangle, User, Waves } from 'lucide-react';
import type { Appearance } from '../engine/appearance';

function Fox() {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    >
      <path d="m3 5 8 4h10l8-4-3 15-10 8-10-8zM6 17l10 8 10-8" />
      <path d="M10 16h3m6 0h3m-8 7h4" />
    </svg>
  );
}
const icons = {
  user: User,
  orbit: Orbit,
  compass: Compass,
  atom: Atom,
  wave: Waves,
  prism: Triangle,
  fox: Fox,
};

export function Avatar({
  avatar = 'user',
  frame = 'plain',
  small = false,
}: Partial<Pick<Appearance, 'avatar' | 'frame'>> & { small?: boolean }) {
  const Icon = icons[avatar] || Eclipse;
  return (
    <span className="mf-avatar" data-border={frame} data-small={small} aria-hidden="true">
      <span>
        <Icon />
      </span>
    </span>
  );
}
