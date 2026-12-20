import { useId } from 'react';

/** Decorative views use no user scores and cannot be mistaken for a live mastery chart. */
export function PassportArt() {
  return (
    <svg viewBox="0 0 170 160" aria-hidden="true" fill="none" strokeLinejoin="round">
      <circle
        cx="85"
        cy="83"
        r="71"
        stroke="#c7fff2"
        opacity=".18"
        strokeDasharray="2 7"
        strokeWidth="3"
      />
      <g transform="rotate(13 85 80)">
        <rect
          x="63"
          y="21"
          width="85"
          height="111"
          rx="9"
          fill="#2d7877"
          stroke="#9de6c6"
          strokeWidth="2"
        />
        <rect x="70" y="28" width="71" height="97" rx="5" stroke="#b9efc7" opacity=".65" />
        <path d="M131 41h-18m-19 74h33" stroke="#a0eab1" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g transform="rotate(-13 77 81)">
        <rect x="29" y="32" width="88" height="113" rx="9" fill="#785632" stroke="#e9bc75" />
        <rect
          x="29"
          y="28"
          width="88"
          height="113"
          rx="9"
          fill="#ffe6ae"
          stroke="#fff3ce"
          strokeWidth="2"
        />
        <rect
          x="35"
          y="34"
          width="76"
          height="101"
          rx="6"
          fill="#163e43"
          stroke="#fabc5f"
          strokeWidth="2"
        />
        <path d="M42 51h62M42 111h62" stroke="#93d6bd" strokeWidth="1.2" opacity=".75" />
        {[0, 1, 2].map((i) => (
          <path
            key={i}
            d="M0 -4 3 0 0 4-3 0Z"
            transform={'translate(' + (62 + 11 * i) + ' 43)'}
            fill="#ffcf72"
          />
        ))}
        <circle cx="73" cy="81" r="23" fill="#28645b" stroke="#d4fbd2" strokeWidth="1.5" />
        <circle cx="73" cy="81" r="27" stroke="#a3dfbb" strokeDasharray="2 4" />
        <path
          d="M59 75q2-4 6-4h21M69 73l-5 16m15-16q-7 22 4 15"
          stroke="#ffe29a"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path d="M56 119h33m-29 7h25" stroke="#a4debe" strokeWidth="2" strokeLinecap="round" />
      </g>
      <path
        d="m133 73 3 10 10 3-10 3-3 10-3-10-10-3 10-3ZM37 18l2 7 7 2-7 2-2 7-2-7-7-2 7-2Z"
        fill="#fff4ba"
      />
    </svg>
  );
}

export function MarathonArt() {
  return (
    <svg viewBox="0 0 460 115" aria-hidden="true" fill="none" preserveAspectRatio="xMaxYMax slice">
      <path d="M0 115Q110 48 195 82Q283 23 374 48L460 0V115Z" fill="#37765b" opacity=".54" />
      <path d="M0 115Q85 92 149 96L248 62L340 95L460 37V115Z" fill="#225542" />
      <path d="M0 115Q120 76 241 92Q299 107 374 66L460 80V115Z" fill="#18382e" />
      <path
        d="M10 100c39-1 55-32 98-32s49 17 84 17c62 0 63-35 105-35 39 0 40 8 81-7"
        stroke="#befaa3"
        strokeWidth="2.5"
        strokeDasharray="4 7"
        strokeLinecap="round"
      />
      {[
        [108, 68],
        [192, 85],
        [297, 50],
        [378, 43],
      ].map(([x, y]) => (
        <g key={x} transform={'translate(' + x + ' ' + y + ')'}>
          <circle r="11" fill="#ace584" opacity=".22" />
          <circle r="6" fill="#e8ffb1" stroke="#2f6f53" strokeWidth="2" />
        </g>
      ))}
      <path d="M378 42V9" stroke="#ffefb9" strokeWidth="3" strokeLinecap="round" />
      <path d="M379 8q11 6 24 1l-4 9 5 7q-14 6-25-1Z" fill="#ffa55b" />
      <path d="M379 8q11 6 24 1l-4 9q-12 4-20-1Z" fill="#ffd884" />
    </svg>
  );
}

export function DuelArt() {
  const id = useId();
  return (
    <svg viewBox="0 0 330 185" aria-hidden="true" fill="none" strokeLinejoin="round">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#f1fcff" />
          <stop offset="1" stopColor="#9aaedf" />
        </linearGradient>
      </defs>
      <g stroke="#a5c7fb" opacity=".33">
        <circle cx="165" cy="92" r="75" strokeDasharray="2 8" strokeWidth="5" />
        <circle cx="165" cy="92" r="67" />
        <path d="M24 92h282M165 8v170" strokeDasharray="3 8" />
      </g>
      {[false, true].map((reversed) => (
        <g key={String(reversed)} transform={reversed ? 'translate(330 0) scale(-1 1)' : ''}>
          <path
            d="M102 27l29 7 86 87-20 19L111 55Z"
            fill={'url(#' + id + ')'}
            stroke="#f5f6ff"
            strokeWidth="2"
          />
          <path d="m102 27 105 103-10 10-86-85Z" fill="#7799ce" />
          <path d="m123 48 85 83" stroke="#33569c" strokeWidth="2.5" />
          <path
            d="m203 133 10-10 28 28-10 10Z"
            fill={reversed ? '#518ffa' : '#dc6c83'}
            stroke="#ffdf94"
            strokeWidth="2.5"
          />
          <path
            d="M187 148l-7-10q18-13 34-33l10 7-11 17-8 9Z"
            fill="#efaa35"
            stroke="#ffe59a"
            strokeWidth="2"
          />
          <path d="m182 138 14-7 15-17 3-9" stroke="#fff0a6" strokeWidth="4" />
          <circle
            cx="236"
            cy="157"
            r="9"
            fill={reversed ? '#518ffa' : '#dc6c83'}
            stroke="#ffdd83"
            strokeWidth="4"
          />
        </g>
      ))}
      <path d="m165 59 5 25 22 6-22 4-5 25-5-25-23-4 23-6Z" fill="#fff8b9" />
      <path
        d="m135 73-13-6m66 5 10-14m-35 6-5-19"
        stroke="#ffca6a"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
