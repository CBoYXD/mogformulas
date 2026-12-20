import { memo, useEffect, useRef, type RefObject } from 'react';
import './treasureGem.css';

const GEMS = ['#74bfff', '#ff98b0', '#63e4be', '#ffce72'];

function gemFlightMs() {
  return typeof Element.prototype.animate === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 385
    : 0;
}

const Crystal = memo(function Crystal({ number }: { number: number }) {
  return (
    <svg
      className="mg-crystal"
      viewBox="0 0 64 58"
      aria-hidden="true"
      style={{ color: GEMS[number - 1] }}
    >
      <path d="M3 20L16 4H48L61 20L32 55Z" fill="currentColor" />
      <path d="M16 4L22 20H3Z" fill="#fff" opacity=".36" />
      <path d="M16 4L32 6L22 20Z" fill="#fff" opacity=".16" />
      <path d="M32 6L48 4L42 20Z" fill="#fff" opacity=".55" />
      <path d="M61 20L42 20L48 4Z" fill="#000" opacity=".11" />
      <path d="M22 20H42L32 55Z" fill="#000" opacity=".18" />
      <path d="M3 20H22L32 55Z" fill="#fff" opacity=".18" />
      <path d="M42 20H61L32 55Z" fill="#000" opacity=".33" />
      <path
        d="M3 20H61M22 20L32 6L42 20"
        stroke="white"
        strokeWidth="1.5"
        opacity=".6"
        fill="none"
      />
      <path
        d="M3 20L16 4H48L61 20L32 55Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <text x="32" y="33" textAnchor="middle" fontWeight="700" fontSize="22" fill="#081229">
        {number}
      </text>
    </svg>
  );
});

/** The same numbered gem is usable on its own or as a reward moving to a chest. */
export function TreasureGem({
  number,
  chest,
}: {
  number: number;
  chest?: RefObject<HTMLDivElement | null>;
}) {
  const prize = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const gem = prize.current,
      box = chest?.current;
    if (!gem || !box) return;
    const duration = gemFlightMs();
    if (!duration) return;
    const source = gem.getBoundingClientRect(),
      target = box.getBoundingClientRect();
    const dx = target.left + target.width / 2 - source.left - source.width / 2;
    const dy = target.top + target.height * 0.45 - source.top - source.height / 2;
    const animation = gem.animate(
      [
        { transform: 'translate(0,0) scale(1)', opacity: 0 },
        { transform: 'translate(0,-10px) scale(1.15)', opacity: 1, offset: 0.15 },
        {
          transform: 'translate(' + dx * 0.62 + 'px,' + (dy - 38) + 'px) scale(1)',
          opacity: 1,
          offset: 0.7,
        },
        { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.45)', opacity: 0 },
      ],
      { duration, easing: 'ease-in-out' },
    );
    return () => animation.cancel();
  }, [chest]);

  return (
    <span className="mg-stone">
      <span className="sr-only">{number}</span>
      <Crystal number={number} />
      {chest && (
        <span className="mg-prize" ref={prize}>
          <Crystal number={number} />
        </span>
      )}
    </span>
  );
}
