import type { PracticeMode } from '../types';
import './practiceMark.css';

const designs = {
  missing: (
    <>
      <g transform="rotate(-12 35 43)">
        <rect x="9" y="18" width="42" height="47" rx="7" fill="var(--art-lilac)" />
        <rect x="9" y="14" width="42" height="47" rx="7" fill="var(--art-paper)" />
        <path d="M17 25h26M16 51h28" stroke="var(--art-lilac-soft)" strokeWidth="1.6" />
        <path
          d="m21 36 9 9m0-9-9 9m15-8h9m-9 5h9"
          stroke="var(--art-lilac-deep)"
          strokeWidth="3.2"
        />
      </g>
      <rect
        x="45"
        y="29"
        width="30"
        height="29"
        rx="5"
        fill="var(--art-lilac-deep)"
        stroke="var(--art-lilac-soft)"
        strokeWidth="2"
        strokeDasharray="3 5"
      />
      <path d="M55 40c0-8 12-7 11 0-1 4-6 3-6 7m0 5v.2" stroke="#fff" strokeWidth="3.3" />
    </>
  ),
  builder: (
    <>
      <path d="M17 34v20l28 10V43Z" fill="var(--art-sage)" />
      <path d="M45 43v21l30-11V34Z" fill="var(--art-sage-deep)" />
      <path d="M17 34 46 24 75 34 45 44Z" fill="var(--art-sage-soft)" />
      <path d="M27 48l9 4m-4-7v10m24-5 8-3m-8 8 8-3" stroke="#fff" strokeWidth="3" />
      <path d="m9 15 24-8 14 5-25 9Z" fill="var(--art-sand-soft)" />
      <path d="m9 15 13 6v14l-13-5Z" fill="var(--art-sand-deep)" />
      <path d="m22 21 25-9v14l-25 9Z" fill="var(--art-sand)" />
      <path d="m31 22 7 4m0-7-7 10" stroke="var(--art-line)" strokeWidth="2.3" />
    </>
  ),
  truth: (
    <>
      <g transform="rotate(-18 29 40)">
        <rect x="9" y="15" width="39" height="49" rx="8" fill="var(--art-rose-deep)" />
        <rect x="9" y="12" width="39" height="48" rx="8" fill="var(--art-rose-soft)" />
        <path d="m19 27 17 17m0-17L19 44" stroke="var(--art-rose-deep)" strokeWidth="6" />
      </g>
      <g transform="rotate(13 54 39)">
        <rect x="33" y="16" width="40" height="48" rx="8" fill="var(--art-sage-deep)" />
        <rect x="33" y="13" width="40" height="47" rx="8" fill="var(--art-sage-soft)" />
        <path d="m43 37 8 9 13-19" stroke="var(--art-sage-deep)" strokeWidth="6" />
      </g>
    </>
  ),
  pairs: (
    <>
      <path
        d="M21 17c22 0 19 39 42 39M21 56c23 0 19-39 42-39"
        stroke="var(--art-lilac)"
        strokeWidth="3"
      />
      <path d="M21 36h42" stroke="var(--ui-sheet-2)" strokeWidth="9" />
      <path d="M21 36h42" stroke="var(--art-blue)" strokeWidth="3" />
      {[17, 36, 55].map((y, i) => (
        <g key={y} fill={['var(--art-lilac)', 'var(--art-blue)', 'var(--art-lilac)'][i]}>
          <rect x="7" y={y - 6.5} width="18" height="13" rx="4" />
          <circle cx="66" cy={y} r="7.5" />
          <path d={'M13 ' + y + 'h6'} stroke="#fff" strokeWidth="2.5" />
        </g>
      ))}
      <path d="m63 36 2 2 4-4" stroke="#fff" strokeWidth="2" />
    </>
  ),
  reverse: (
    <>
      <g transform="rotate(14 48 39)">
        <rect x="27" y="12" width="43" height="51" rx="7" fill="var(--art-sand-deep)" />
        <rect x="27" y="9" width="43" height="50" rx="7" fill="var(--art-sand-soft)" />
        <path d="M34 37h27" stroke="var(--art-sand)" strokeWidth="2" />
        <path
          d="M57 24q-6-6-11 3l-3 12q-2 6-7 4m4-12h14"
          stroke="var(--art-line)"
          strokeWidth="4"
        />
      </g>
      <path
        d="M22 34C7 52 28 67 43 56m-22-6 1-17-16 5"
        stroke="var(--art-sand-deep)"
        strokeWidth="5"
      />
    </>
  ),
  twins: (
    <>
      <path d="M42 8v56" stroke="var(--ui-ink-3)" strokeWidth="1.6" strokeDasharray="2 5" />
      <path d="m8 22 13-10 15 11-4 26-11 12-11-12Z" fill="var(--art-rose-deep)" />
      <path d="m8 22 13-10 15 11-15 6Zm13 7-11 20 11 12Z" fill="var(--art-rose)" />
      <path d="m76 22-13-10-15 11 4 26 11 12 11-12Z" fill="var(--art-lilac-deep)" />
      <path d="m76 22-13-10-15 11 15 6Zm-13 7 11 20-11 12Z" fill="var(--art-lilac)" />
      <path d="M14 38h14m-7-7v14m35-7h14" stroke="#fff" strokeWidth="3.4" />
    </>
  ),
  marathon: (
    <>
      <path d="m3 62 17-29 6 10L45 9l24 39 4-3 9 17Z" fill="var(--art-sage-deep)" />
      <path d="m26 43 19-34 24 39-20-14-14 7Z" fill="var(--art-sand-soft)" />
      <path d="m3 62 17-29 15 24 25-23 22 28Z" fill="var(--art-sage)" />
      <path
        d="M12 62c12-16 19-2 32-13s19-9 19-26"
        stroke="var(--art-paper)"
        strokeWidth="3"
        strokeDasharray="4 5"
      />
      <path d="M63 32V8" stroke="var(--art-sand-deep)" strokeWidth="2" />
      <path d="m63 8 15 6-15 6Z" fill="var(--art-rose)" />
      <circle cx="12" cy="62" r="4" fill="var(--art-paper)" />
    </>
  ),
};

export function PracticeMark({ mode }: { mode: PracticeMode }) {
  return (
    <span className="pp-mark" data-practice={mode} aria-hidden="true">
      <svg viewBox="0 0 84 72" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {designs[mode]}
      </svg>
    </span>
  );
}
