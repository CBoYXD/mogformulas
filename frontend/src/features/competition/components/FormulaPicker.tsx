import { Check, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import type { FormulaOption } from '../../../types/competition';
import { FORMULA_MAP } from '../../../data/formulas';
import { FitFormula } from '../../../components/FitFormula';
import { referenceFormulaLayout } from '../../../components/referenceFormulaLayout';
import { useFormulaPicker } from '../hooks/useFormulaPicker';
import { formulaName } from '../engine/rooms';

interface Props {
  options: FormulaOption[];
  selected: string[];
  change: (ids: string[]) => void;
  maximum: number;
}

export function FormulaPicker({ options, selected, change, maximum }: Props) {
  const picker = useFormulaPicker(options, selected, change, maximum);
  const full = picker.selection.size >= maximum;
  return (
    <section className="cp-stack">
      <div className="cp-search">
        <label>
          <Search size={17} />
          <input
            type="search"
            aria-label="Пошук у списку формул"
            placeholder="Назва або вираз"
            className="ui-input"
            value={picker.search}
            onChange={(event) => picker.query(event.target.value)}
          />
        </label>
        <select
          aria-label="Тема формул"
          className="ui-input"
          value={picker.topic}
          onChange={(event) => picker.filter(event.target.value)}
        >
          <option value="">Усі теми</option>
          {picker.topics.map((topic) => (
            <option key={topic.id} value={topic.id}>
              {topic.title}
            </option>
          ))}
        </select>
      </div>
      <div className="cp-row">
        <button
          type="button"
          className="ui-choice text-sm"
          aria-pressed={picker.onlySelected}
          onClick={picker.toggleView}
        >
          Лише обрані · {selected.length}
        </button>
        {!picker.onlySelected && (
          <button
            type="button"
            className="ui-link text-sm"
            disabled={full || !picker.visible.some((f) => !picker.selection.has(f.formulaId))}
            onClick={picker.addVisible}
          >
            Додати сторінку
          </button>
        )}
        <button
          type="button"
          className="ui-link text-sm"
          disabled={!selected.length}
          onClick={() => change([])}
        >
          Очистити вибір
        </button>
      </div>
      <div className="cp-row">
        <p className="cp-note" role="status">
          {picker.matches} у списку · обрано {selected.length} з {maximum}
        </p>
        {picker.count > 1 && (
          <div className="cp-pagination">
            <button
              type="button"
              className="ui-icon-btn"
              aria-label="Попередня сторінка"
              disabled={picker.current === 0}
              onClick={() => picker.go(picker.current - 1)}
            >
              <ChevronLeft size={18} />
            </button>
            <span>
              {picker.current + 1} / {picker.count}
            </span>
            <button
              type="button"
              className="ui-icon-btn"
              aria-label="Наступна сторінка"
              disabled={picker.current + 1 === picker.count}
              onClick={() => picker.go(picker.current + 1)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>
      {picker.visible.length === 0 && (
        <p className="cp-note">У цьому списку немає формул. Змініть пошук або фільтр.</p>
      )}
      <div className="cp-formula-grid">
        {picker.visible.map((item) => {
          const id = item.formulaId;
          const active = picker.selection.has(id);
          const card = FORMULA_MAP[id];
          return (
            <button
              type="button"
              key={id}
              className="cp-formula"
              data-testid={'choose-' + id}
              role="checkbox"
              aria-checked={active}
              onClick={() => picker.toggle(id)}
              disabled={!active && full}
            >
              <span>
                <strong>{formulaName(item)}</strong>
                <span className="cp-check">{active && <Check size={15} />}</span>
              </span>
              {card && (
                <FitFormula
                  displayMode
                  latex={card.latex}
                  visualLatex={referenceFormulaLayout(card)}
                />
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
