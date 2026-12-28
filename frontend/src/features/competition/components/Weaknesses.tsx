import { useId, useRef, useState } from 'react';
import { useMotion } from '../../../hooks/useMotion';
import { ChevronDown, ChevronUp, ListChecks, RefreshCw, X } from 'lucide-react';
import { useCompetition } from '../hooks/useCompetition';
import type { SrsMap } from '../../../types/curriculum';
import type { RoomCatalog } from '../../../types/competition';
import { suggestWeaknesses } from '../engine/rooms';
import { useChange, useCompetitionData } from '../hooks/useCompetitionData';
import { Notice, ReadPanel } from './Feedback';
import { FormulaPicker } from './FormulaPicker';

interface Props {
  published: string[];
  srs: SrsMap;
  refresh: () => void;
}

function EditSelection({ published, srs, refresh, catalog }: Props & { catalog: RoomCatalog }) {
  const competition = useCompetition();
  const [selection, setSelection] = useState(published);
  const available = suggestWeaknesses(srs, catalog.formulas);
  const action = useChange(refresh);
  const save = async (ids: string[]) => {
    if (
      await action.run(
        () => competition.shareWeaknesses(ids),
        ids.length ? 'Список оновлено.' : 'Список видалено.',
      )
    )
      setSelection(ids);
  };
  return (
    <div className="cp-stack">
      <p className="cp-note">
        Оберіть формули вручну або додайте картки з помилками й опануванням нижче 80%. Друзі
        побачать лише спільні труднощі.
      </p>
      <div className="cp-row">
        <button
          type="button"
          className="ui-btn ui-btn-secondary"
          disabled={!available.length || action.pending}
          onClick={() => setSelection(available)}
        >
          <RefreshCw size={16} />
          Взяти мої помилки · {available.length}
        </button>
        <div className="cp-row">
          <button
            type="button"
            className="ui-link"
            disabled={!published.length || action.pending}
            onClick={() => save([])}
          >
            Відкликати список
          </button>
          <button
            type="button"
            className="ui-btn ui-btn-gold"
            disabled={action.pending || !selection.length}
            onClick={() => save(selection)}
          >
            Зберегти для дуелей · {selection.length}
          </button>
        </div>
      </div>
      <Notice notice={action.notice} />
      <FormulaPicker
        options={catalog.formulas}
        selected={selection}
        change={setSelection}
        maximum={catalog.formulas.length}
      />
    </div>
  );
}

function WeaknessEditor(props: Props) {
  const competition = useCompetition();
  const catalog = useCompetitionData(competition.catalog);
  return (
    <ReadPanel state={catalog}>{(data) => <EditSelection {...props} catalog={data} />}</ReadPanel>
  );
}

export function Weaknesses(props: Props) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const motion = useMotion();
  const toggle = useRef<HTMLButtonElement>(null);
  const editor = useRef<HTMLElement>(null);
  function expand(next: boolean) {
    setOpen(next);
    requestAnimationFrame(() => {
      const target = next ? editor.current : toggle.current;
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({
        block: next ? 'start' : 'nearest',
        behavior: motion ? 'smooth' : 'instant',
      });
    });
  }
  return (
    <>
      <section className="cp-block cp-weak">
        <div>
          <h2 className="cp-friend-title">
            <ListChecks size={19} />
            Мої слабкі місця{' '}
            <span className="cp-total">
              <span className="sr-only">· </span>
              {props.published.length}
            </span>
          </h2>
          <p className="cp-note">
            Оберіть формули для повторення. У дуелі ви отримаєте завдання, складні для вас обох.
          </p>
        </div>
        <button
          type="button"
          ref={toggle}
          className="ui-btn ui-btn-secondary"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={() => expand(!open)}
        >
          {open ? 'Згорнути список' : 'Обрати формули'}
          {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </section>
      {open && (
        <section
          className="cp-block cp-stack cp-weak-editor"
          id={id}
          ref={editor}
          tabIndex={-1}
          aria-label="Формули для дуелей"
        >
          <div className="cp-row">
            <h3 className="cp-friend-title">Формули для дуелей</h3>
            <button
              type="button"
              className="ui-icon-btn"
              aria-label="Закрити вибір формул"
              onClick={() => expand(false)}
            >
              <X size={16} />
            </button>
          </div>
          <WeaknessEditor {...props} />
        </section>
      )}
    </>
  );
}
