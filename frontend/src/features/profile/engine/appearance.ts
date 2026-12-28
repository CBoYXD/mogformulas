// Only short, validated identifiers are persisted. Labels and artwork are shipped with the app.
export const AVATARS = {
  user: 'Портрет',
  compass: 'Циркуль',
  orbit: 'Орбіта',
  atom: 'Атом',
  wave: 'Хвиля',
  fox: 'Лис',
  prism: 'Призма',
};
export const MONOGRAM = {
  user: '∑',
  orbit: '◎',
  compass: '∠',
  atom: '⚛',
  prism: '△',
  wave: '∿',
  fox: 'φ',
};
export const FRAMES = { plain: 'Проста', silver: 'Срібло', prism: 'Спектр', laurel: 'Лавр' };
export const TITLES = {
  student: 'Дослідник формул',
  cartographer: 'Картограф знань',
  mind: 'Майстер асоціацій',
  quantum: 'Квант думки',
  orbit: 'Ловець орбіт',
  silent: 'Без титулу',
};
export const ACCENTS = { amber: 'Бурштин', mint: 'Малахіт', ocean: 'Океан', iris: 'Ірис' };
export const FORMULAS = {
  book: 'Підручник',
  chalk: 'Крейда',
  paper: 'Зошит',
  terminal: 'Термінал',
};
export const SOUNDS = { classic: 'Класичний', glass: 'Скло', synth: 'Синтезатор', retro: 'Ретро' };
export const SHOWCASE_SIZE = 3;

export interface Appearance {
  avatar: keyof typeof AVATARS;
  frame: keyof typeof FRAMES;
  title: keyof typeof TITLES;
  accent: keyof typeof ACCENTS;
  formula: keyof typeof FORMULAS;
  sound: keyof typeof SOUNDS;
  animated: boolean;
  showcase: string[];
}

export const defaults = (): Appearance => ({
  avatar: 'user',
  frame: 'plain',
  title: 'student',
  accent: 'amber',
  formula: 'book',
  sound: 'classic',
  animated: true,
  showcase: [],
});

function option<T extends object>(options: T, key: unknown, fallback: keyof T): keyof T {
  return typeof key === 'string' && Object.hasOwn(options, key) ? (key as keyof T) : fallback;
}

export function decodeAppearance(value: unknown): Appearance {
  const initial = defaults();
  if (!value || typeof value !== 'object') return initial;
  const source = value as Partial<Appearance>;
  return {
    avatar: option(AVATARS, source.avatar, initial.avatar),
    frame: option(FRAMES, source.frame, initial.frame),
    title: option(TITLES, source.title, initial.title),
    accent: option(ACCENTS, source.accent, initial.accent),
    formula: option(FORMULAS, source.formula, initial.formula),
    sound: option(SOUNDS, source.sound, initial.sound),
    animated: typeof source.animated === 'boolean' ? source.animated : initial.animated,
    showcase: Array.isArray(source.showcase)
      ? [
          ...new Set(
            source.showcase.filter(
              (id) => typeof id === 'string' && /^[a-z]+:[a-z0-9-]{1,90}$/i.test(id),
            ),
          ),
        ].slice(0, SHOWCASE_SIZE)
      : [],
  };
}

export function pinAward(current: readonly string[], id: string) {
  if (current.includes(id)) return current.filter((item) => item !== id);
  if (current.length >= SHOWCASE_SIZE) return [...current];
  return [...current, id];
}
