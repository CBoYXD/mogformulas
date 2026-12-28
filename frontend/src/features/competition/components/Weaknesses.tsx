import { useState } from 'react';
import { ListChecks, RefreshCw } from 'lucide-react';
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
        Можна обрати формули самостійно або взяти картки з помилками й опануванням нижче 80%. Після
        збереження сервер отримає тільки коди цих карток. Друзі побачать спільні труднощі.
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
  return (
    <section className="cp-block cp-stack">
      <div className="cp-row">
        <h3 className="ui-heading flex items-center gap-2 text-base">
          <ListChecks size={18} className="text-ink-2" />
          Мої слабкі місця · {props.published.length}
        </h3>
        <button
          type="button"
          className="ui-link"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? 'Згорнути список' : 'Обрати формули'}
        </button>
      </div>
      {open ? (
        <WeaknessEditor {...props} />
      ) : (
        <p className="cp-note">
          Увімкніть для дуелей формули, які хочете повторити. Сервер добере завдання, складні для
          вас обох.
        </p>
      )}
    </section>
  );
}
