/** Decorative views use no user scores and cannot be mistaken for a live mastery chart. */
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
