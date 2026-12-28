// A small diagram of the idea behind each course. All share the same 96 × 76 viewport.
import type { ReactNode } from 'react';

const axes = <path d="M9 43H90l-4-3m4 3-4 3 M35 68V7l-3 4m3-4 3 4" opacity=".47" />;
const point = (x: number, y: number) => (
  <circle cx={x} cy={y} r="2.8" fill="currentColor" stroke="none" />
);
const cube = (
  <path d="M47 6 79 21 47 38 15 21Z M15 21V54L47 70 79 54V21 M47 38V70 M47 6V39L15 54 M47 39 79 54" />
);
const divided = (
  <>
    <path d="M20 9H77V66H20Z" fill="currentColor" fillOpacity=".09" />
    <path d="M20 9H55V44H20Z M55 44H77V66H55Z" fill="currentColor" fillOpacity=".3" />
    <path
      d="M13 9V66M10 9H16 M10 44H16 M10 66H16 M20 72H77M20 69V75M55 69V75M77 69V75"
      opacity=".5"
    />
  </>
);
const wave = <path d="M6 38Q16-11 28 38T50 38T72 38T94 38" />;
const sine = (
  <>
    <path d="M5 38H91" opacity=".55" />
    {wave}
    {point(17, 14)}
    {point(39, 62)}
  </>
);
const ramp = (
  <>
    {axes}
    <path d="M11 62 87 8 M10 14 79 57" />
    {point(47, 36)}
  </>
);
const sphere = (
  <>
    <circle cx="48" cy="38" r="30" fill="currentColor" fillOpacity=".12" />
    <ellipse cx="48" cy="38" rx="30" ry="9" />
    <ellipse cx="48" cy="38" rx="13" ry="30" transform="rotate(22 48 38)" />
  </>
);
const sketches: Record<string, ReactNode> = {
  'alg-fsu': divided,
  'alg-powers': (
    <>
      {axes}
      <path d="M35 43C37 23 62 16 88 11 M35 43 10 18 M35 43 70 8" />
      {point(35, 43)}
      {point(62, 17)}
    </>
  ),
  'alg-quad': (
    <>
      {axes}
      <path d="M14 8Q46 124 79 8" strokeWidth="2.2" />
      {point(26, 43)}
      {point(67, 43)}
      <path d="M46 14V66" strokeDasharray="3 4" />
    </>
  ),
  'alg-prog': (
    <>
      {[10, 19, 30, 43, 58].map((height, i) => (
        <rect
          key={i}
          x={12 + i * 15}
          y={67 - height}
          width="10"
          height={height}
          rx="1"
          fill="currentColor"
          fillOpacity={0.07 + i * 0.07}
        />
      ))}
    </>
  ),
  'alg-num': (
    <>
      <circle cx="48" cy="38" r="29" />
      <path d="M48 38V9A29 29 0 0 1 73 52Z" fill="currentColor" fillOpacity=".33" />
      <path d="M48 38 25 56M48 38 25 20" />
    </>
  ),
  'alg-linear': ramp,
  'alg-rat': (
    <>
      {axes}
      <path d="M4 50Q26 48 30 72 M41 7Q46 39 90 38" />
    </>
  ),
  'alg-func': (
    <>
      {axes}
      <path d="M11 65C40-32 50 107 87 12" />
      {point(35, 25)}
      {point(67, 45)}
    </>
  ),
  'alg-fn10': (
    <>
      <path d="M5 45H91 M48 8V69" opacity=".6" />
      <path d="M11 9Q30 96 48 35 Q66 96 85 9" />
    </>
  ),
  'alg-log': (
    <>
      {axes}
      <path d="M39 70C40 37 53 24 87 15" />
      {point(47, 35)}
    </>
  ),
  'alg-trig-base': (
    <>
      <circle cx="48" cy="38" r="29" />
      <path d="M8 38H88 M48 4V72 M48 38 67 16V38" />
      {point(67, 16)}
    </>
  ),
  'alg-trig-adv': sine,
  'alg-deriv': (
    <>
      {axes}
      <path d="M10 60Q60 65 74 6 M34 68 87 10" />
      {point(58, 42)}
    </>
  ),
  'alg-integ': (
    <>
      <path d="M10 9V65H90" />
      <path d="M10 65V56Q54 62 82 9V65Z" fill="currentColor" fillOpacity=".22" />
      <path d="M21 56V65 M32 54V65 M43 51V65 M54 45V65 M65 35V65 M76 20V65" />
    </>
  ),
  'alg-comb': (
    <>
      <path d="M48 9 29 34 14 62 M29 34 38 62 M48 9 67 34 58 62 M67 34 82 62" />
      {point(48, 9)}
      {point(29, 34)}
      {point(67, 34)}
      {[14, 38, 58, 82].map((x) => (
        <circle key={x} cx={x} cy="62" r="5" fill="currentColor" />
      ))}
    </>
  ),
  'geo-angles': (
    <>
      <path d="M9 21H88M9 55H88M15 69 80 7" />
      <path d="M67 21A12 12 0 0 0 71 30 M44 55A12 12 0 0 0 40 47" />
    </>
  ),
  'geo-tri': (
    <>
      <path d="M13 63V12L83 63Z" fill="currentColor" fillOpacity=".14" />
      <path d="M13 52H24V63 M63 63Q61 56 68 52" />
    </>
  ),
  'geo-quad': (
    <>
      <path d="M8 60 28 17H87L67 60Z" fill="currentColor" fillOpacity=".13" />
      <path d="M28 17V60M28 52H36V60" strokeDasharray="3 3" />
    </>
  ),
  'geo-circ': (
    <>
      <circle cx="48" cy="38" r="30" />
      <path d="M48 38 63 12A30 30 0 0 1 78 38Z" fill="currentColor" fillOpacity=".35" />
      {point(48, 38)}
    </>
  ),
  'geo-vec': (
    <>
      <path d="M13 61 48 10 47 20 M48 10 39 13 M13 61 83 47 74 43 M83 47 77 54" />
      {point(13, 61)}
    </>
  ),
  'geo-transf': (
    <>
      <path d="M48 6V69" strokeDasharray="3 4" />
      <path d="M35 8V60H7Z M61 8V60H89Z" fill="currentColor" fillOpacity=".17" />
    </>
  ),
  'geo-space': (
    <>
      <path d="M5 53 29 26 89 38 65 65Z" fill="currentColor" fillOpacity=".12" />
      <path d="M48 44V7 M58 46V37L48 35" />
      {point(48, 44)}
    </>
  ),
  'geo-stereo-poly': cube,
  'geo-stereo-round': sphere,
  'phy-measure': (
    <g transform="rotate(-35 48 38)">
      <rect x="8" y="25" width="80" height="26" rx="3" />
      {Array.from({ length: 13 }, (_, i) => (
        <path key={i} d={'M' + (12 + i * 6) + ' 25v' + (i % 3 ? 6 : 12)} />
      ))}
    </g>
  ),
  'phy-kin': (
    <>
      <path d="M6 64Q45-40 90 64" strokeDasharray="3 4" />
      {point(6, 64)}
      {point(47, 12)}
      {point(90, 64)}
      <path d="M18 36 41 7M41 7 32 10 M41 7 40 17" />
    </>
  ),
  'phy-dyn': (
    <>
      <circle cx="38" cy="42" r="18" fill="currentColor" fillOpacity=".2" />
      <ellipse cx="44" cy="38" rx="43" ry="22" transform="rotate(-30 44 38)" />
      {point(78, 14)}
    </>
  ),
  'phy-stat': (
    <>
      <path d="M40 58 49 39 58 58Z M9 27 87 49 M20 30V45H6V27Z M71 44V60H82V47Z" />
      {point(49, 39)}
    </>
  ),
  'phy-cons': (
    <>
      <path d="M10 9H84M48 9 20 48 M48 9V58 M48 9 76 48" />
      <path d="M20 48Q48 69 76 48" strokeDasharray="3 3" />
      {[20, 48, 76].map((x) => (
        <circle key={x} cx={x} cy={x === 48 ? 58 : 48} r="7" fill="currentColor" fillOpacity=".3" />
      ))}
    </>
  ),
  'phy-osc': sine,
  'phy-mkt': (
    <>
      <rect x="19" y="10" width="59" height="56" rx="3" />
      <path d="M19 27H78 M48 27V4" />
      {point(30, 59)}
      {point(38, 44)}
      {point(64, 52)}
      {point(55, 35)}
      {point(23, 35)}
    </>
  ),
  'phy-thermo': (
    <>
      <path d="M19 10V64H89 M20 64 39 40 65 40 83 11" />
      {point(39, 40)}
      {point(65, 40)}
    </>
  ),
  'phy-estat': (
    <>
      <path d="M25 38H71 M25 38C33-5 63-5 71 38 M25 38C33 81 63 81 71 38 M25 38C0-2 4 73 25 38 M71 38C96-2 92 73 71 38" />
      {point(25, 38)}
      {point(71, 38)}
    </>
  ),
  'phy-dc': (
    <>
      <path d="M40 17H13V56H35 M50 17H83V56H61 M40 6V28 M50 12V22 M35 49H61V63H35Z" />
      {point(13, 37)}
      {point(83, 37)}
    </>
  ),
  'phy-media': (
    <>
      <path d="M12 22H84M12 54H84 M20 38H44L38 33 M44 38 38 43" />
      {point(57, 37)}
      {point(70, 46)}
      {point(78, 30)}
    </>
  ),
  'phy-mag': (
    <>
      {[-48, -24, 0, 24, 48].map((y) => (
        <ellipse key={y} cx="48" cy="38" rx="36" ry="17" transform={'rotate(' + y + ' 48 38)'} />
      ))}
    </>
  ),
  'phy-emw': (
    <>
      {sine}
      <g transform="translate(0 19) scale(1 .5)">{wave}</g>
    </>
  ),
  'phy-opt': (
    <>
      <path d="M6 38H90 M48 6V70" opacity=".55" strokeDasharray="3 3" />
      <path d="M17 9 48 38 62 67M48 38 79 9" />
      {point(48, 38)}
    </>
  ),
  'phy-rel-q': (
    <>
      {[0, 60, 120].map((a) => (
        <ellipse key={a} cx="48" cy="38" rx="36" ry="13" transform={'rotate(' + a + ' 48 38)'} />
      ))}
      {point(48, 38)}
      {point(84, 38)}
    </>
  ),
};

export function CourseSketch({ topic }: { topic: string }) {
  return (
    <svg
      viewBox="0 0 96 76"
      stroke="currentColor"
      fill="none"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="cr-sketch"
    >
      {sketches[topic]}
    </svg>
  );
}
