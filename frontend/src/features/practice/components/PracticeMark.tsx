import type { PracticeMode } from '../types';
import './practiceMark.css';

const designs = {
  missing: (
    <>
      <g transform="rotate(-12 35 43)">
        <rect x="9" y="18" width="42" height="47" rx="7" fill="#9771df" />
        <rect x="9" y="14" width="42" height="47" rx="7" fill="#e8ddff" />
        <path d="M17 25h26M16 51h28" stroke="#c2a4ff" strokeWidth="1.6" />
        <path d="m21 36 9 9m0-9-9 9m15-8h9m-9 5h9" stroke="#683ca4" strokeWidth="3.2" />
      </g>
      <rect
        x="45"
        y="29"
        width="30"
        height="29"
        rx="5"
        fill="#603aa8"
        stroke="#dfc6ff"
        strokeWidth="2"
        strokeDasharray="3 5"
      />
      <path d="M55 40c0-8 12-7 11 0-1 4-6 3-6 7m0 5v.2" stroke="#fff" strokeWidth="3.3" />
      <path d="m66 5 3 9 9 3-9 3-3 8-3-8-8-3 8-3Z" fill="#ffd378" />
    </>
  ),
  builder: (
    <>
      <g transform="matrix(.87 .24 -.85 .25 44 22)">
        <rect x="0" y="0" width="36" height="33" rx="5" fill="#1e9c99" />
        <rect x="0" y="0" width="35" height="32" rx="4" fill="#5fddd2" />
      </g>
      <path d="M17 34v20l28 10V43Z" fill="#33b9ab" stroke="#71f6e0" strokeWidth="1.7" />
      <path d="M45 43v21l30-11V34Z" fill="#287b86" stroke="#50ddca" strokeWidth="1.7" />
      <path d="M17 34 46 24 75 34 45 44Z" fill="#9affee" />
      <path d="M27 48l9 4m-4-7v10m24-5 8-3m-8 8 8-3" stroke="#fff" strokeWidth="3" />
      <path d="m9 15 24-8 14 5v14l-25 9-13-5Z" fill="#168c9e" />
      <path d="m9 15 24-8 14 5-25 9Z" fill="#ffedb5" />
      <path d="m9 15 13 6v14l-13-5Z" fill="#e3972b" />
      <path d="m22 21 25-9v14l-25 9Z" fill="#ffc865" />
      <path d="m31 22 7 4m0-7-7 10" stroke="#8c4b1f" strokeWidth="2.3" />
      <path d="M59 10v10m-5-5h10" stroke="#92fcde" strokeWidth="2" />
    </>
  ),
  truth: (
    <>
      <g transform="rotate(-18 29 40)">
        <rect x="9" y="15" width="39" height="49" rx="9" fill="#a13f61" />
        <rect x="9" y="12" width="39" height="48" rx="9" fill="#ff91a4" />
        <path d="m19 27 17 17m0-17L19 44" stroke="#a9284b" strokeWidth="6" />
      </g>
      <g transform="rotate(13 54 39)">
        <rect x="33" y="16" width="40" height="48" rx="8" fill="#158362" />
        <rect
          x="33"
          y="13"
          width="40"
          height="47"
          rx="8"
          fill="#7af0b9"
          stroke="#c7ffdb"
          strokeWidth="1.4"
        />
        <path d="m43 37 8 9 13-19" stroke="#12674b" strokeWidth="6" />
      </g>
    </>
  ),
  pairs: (
    <>
      <path d="M21 17c22 0 19 39 42 39M21 56c23 0 19-39 42-39" stroke="#ab93ff" strokeWidth="3" />
      <path d="M21 36h42" stroke="#152953" strokeWidth="11" />
      <path d="M21 36h42" stroke="#8ad8ff" strokeWidth="3" />
      {[17, 36, 55].map((y, i) => (
        <g key={y} fill={['#b6a1ff', '#84e0ff', '#b6a1ff'][i]}>
          <rect x="7" y={y - 6.5} width="18" height="13" rx="4" />
          <circle cx="66" cy={y} r="7.5" />
          <path d={'M13 ' + y + 'h6'} stroke="#214785" strokeWidth="2.5" />
        </g>
      ))}
      <path d="m63 36 2 2 4-4" stroke="#1e4a92" strokeWidth="2" />
    </>
  ),
  reverse: (
    <>
      <g transform="rotate(14 48 39)">
        <rect x="27" y="12" width="43" height="51" rx="7" fill="#b06132" />
        <rect x="27" y="9" width="43" height="50" rx="7" fill="#ffe4ad" />
        <path d="M34 37h27" stroke="#edbd73" strokeWidth="2" />
        <path d="M57 24q-6-6-11 3l-3 12q-2 6-7 4m4-12h14" stroke="#a25530" strokeWidth="4" />
      </g>
      <path d="M22 35C7 53 28 68 43 57m-22-6 1-17-16 5" stroke="#ffb041" strokeWidth="7" />
      <path d="M22 33C7 51 28 66 43 55m-22-6 1-17-16 5" stroke="#ffda79" strokeWidth="4" />
    </>
  ),
  twins: (
    <>
      <path d="M42 8v56" stroke="#ffbddc" strokeWidth="1.6" strokeDasharray="2 5" />
      <path
        d="m8 22 13-10 15 11-4 26-11 12-11-12Z"
        fill="#ab4e8c"
        stroke="#ffabcf"
        strokeWidth="1.8"
      />
      <path d="m8 22 13-10 15 11-15 6Zm13 7-11 20 11 12Z" fill="#ff9ac4" />
      <path
        d="m76 22-13-10-15 11 4 26 11 12 11-12Z"
        fill="#6754b4"
        stroke="#c5a6ff"
        strokeWidth="1.8"
      />
      <path d="m76 22-13-10-15 11 15 6Zm-13 7 11 20-11 12Z" fill="#b89dfd" />
      <path d="M14 38h14m-7-7v14m35-7h14" stroke="#fff" strokeWidth="3.4" />
    </>
  ),
  marathon: (
    <>
      <path d="m3 62 17-29 6 10L45 9l24 39 4-3 9 17Z" fill="#41725b" />
      <path d="m26 43 19-34 24 39-20-14-14 7Z" fill="#f1e1ab" />
      <path d="m3 62 17-29 15 24 25-23 22 28Z" fill="#76c093" />
      <path
        d="M12 62c12-16 19-2 32-13s19-9 19-26"
        stroke="#ffeabb"
        strokeWidth="3"
        strokeDasharray="4 5"
      />
      <path d="M63 32V8l15 6-15 6Z" fill="#ff815a" stroke="#ffc68e" strokeWidth="2" />
      <circle cx="12" cy="62" r="4" fill="#fff2c7" />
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
