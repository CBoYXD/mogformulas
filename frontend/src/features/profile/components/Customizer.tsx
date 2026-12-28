import { FitFormula } from '../../../components/FitFormula';
import { usePlayer } from '../../../context/PlayerContext';
import {
  ACCENTS,
  AVATARS,
  FORMULAS,
  FRAMES,
  SOUNDS,
  TITLES,
  type Appearance,
} from '../engine/appearance';
import { Avatar } from './Avatar';

interface SelectorProps<T extends string> {
  title: string;
  options: Record<T, string>;
  value: T;
  choose: (next: T) => void;
  locked?: (item: T) => boolean;
}
function Selector<T extends string>({ title, options, value, choose, locked }: SelectorProps<T>) {
  return (
    <fieldset>
      <legend>{title}</legend>
      <div className="mf-choices">
        {(Object.keys(options) as T[]).map((key) => (
          <button
            type="button"
            key={key}
            data-swatch={options === ACCENTS ? key : undefined}
            aria-pressed={value === key}
            onClick={() => choose(key)}
            disabled={locked?.(key)}
          >
            {options[key]}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function Customizer() {
  const {
    appearance,
    earnedLaurel,
    changeAppearance,
    theme,
    setTheme,
    soundEnabled,
    setSoundEnabled,
  } = usePlayer();
  return (
    <section className="mf-custom">
      <div className="mf-group">
        <h2>Моя картка</h2>
        <fieldset>
          <legend>Аватар</legend>
          <div className="mf-choices mf-avatars">
            {(Object.keys(AVATARS) as Appearance['avatar'][]).map((avatar) => (
              <button
                key={avatar}
                type="button"
                title={AVATARS[avatar]}
                aria-label={AVATARS[avatar]}
                aria-pressed={avatar === appearance.avatar}
                onClick={() => changeAppearance({ avatar })}
              >
                <Avatar avatar={avatar} frame={appearance.frame} small />
              </button>
            ))}
          </div>
        </fieldset>
        <Selector
          title="Рамка"
          options={FRAMES}
          value={appearance.frame}
          choose={(frame) => changeAppearance({ frame })}
          locked={(frame) => frame === 'laurel' && !earnedLaurel}
        />
        <p>
          {earnedLaurel
            ? 'Лаврова рамка відкрита й доступна для вашого профілю.'
            : 'Рамку «Лавр» дає бездоганний марафон будь-якої теми.'}
        </p>
        <label className="mf-title-select">
          Титул
          <select
            className="ui-input"
            value={appearance.title}
            onChange={(event) =>
              changeAppearance({ title: event.target.value as Appearance['title'] })
            }
          >
            {Object.entries(TITLES).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="mf-check">
          <input
            type="checkbox"
            checked={appearance.animated}
            onChange={(e) => changeAppearance({ animated: e.target.checked })}
          />
          Анімація карток і нагород
        </label>
      </div>
      <div className="mf-group">
        <h2>Оформлення</h2>
        <Selector
          title="Режим"
          options={{ dark: 'Темний', light: 'Світлий' }}
          value={theme}
          choose={setTheme}
        />
        <Selector
          title="Палітра"
          options={ACCENTS}
          value={appearance.accent}
          choose={(accent) => changeAppearance({ accent })}
        />
        <Selector
          title="Стиль формул"
          options={FORMULAS}
          value={appearance.formula}
          choose={(formula) => changeAppearance({ formula })}
        />
        <div className="mf-preview">
          <FitFormula latex={'\\cos 2\\alpha=2\\cos^2\\alpha-1'} displayMode />
        </div>
        <Selector
          title="Звуковий набір"
          options={SOUNDS}
          value={appearance.sound}
          choose={(sound) => changeAppearance({ sound })}
        />
        <label className="mf-check">
          <input
            type="checkbox"
            checked={soundEnabled}
            onChange={(e) => setSoundEnabled(e.target.checked)}
          />
          Відтворювати звуки
        </label>
      </div>
    </section>
  );
}
