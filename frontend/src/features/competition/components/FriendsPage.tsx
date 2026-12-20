import { RefreshCw, Swords } from 'lucide-react';
import type { RoomSettings } from '../../../types/battle';
import type { Comparison } from '../../../types/competition';
import type { SrsMap } from '../../../types/curriculum';
import { useCompetition } from '../hooks/useCompetition';
import { FORMULA_MAP } from '../../../data/formulas';
import { useComparison, useCompetitionData } from '../hooks/useCompetitionData';
import { ReadPanel } from './Feedback';
import { ComparisonPanel } from './ComparisonPanel';
import { PeerList } from './PeerList';
import { RoomRules } from './RoomRules';
import { Weaknesses } from './Weaknesses';

interface Props {
  uid?: string;
  select: (id: string) => void;
  create: (settings: RoomSettings) => void;
  live: boolean;
  srs: SrsMap;
  ghost: (id: string) => void;
  onCourse?: (topic: string, id: string) => void;
  onReview?: (ids: string[]) => void;
}

type PairProps = Pick<Props, 'create' | 'live' | 'onCourse' | 'onReview'>;

function SharedRoom({ data, create, live, onCourse, onReview }: PairProps & { data: Comparison }) {
  const competition = useCompetition();
  const ids = data.commonFormulaIds;
  const state = useCompetitionData(competition.catalog, ids.length > 0);
  return (
    <section className="cp-stack cp-subsection">
      <h3 className="ui-heading flex items-center gap-2">
        <Swords size={18} className="text-mark" />
        Дуель на слабких місцях
      </h3>
      <p className="cp-note">
        Сервер підбирає завдання, складні для вас обох. Він враховує останні п’ять спроб кожної
        формули в дуелях і ваші збережені списки.
      </p>
      {!ids.length ? (
        <p className="cp-note">
          Поки немає спільних складних формул. Збережіть свої списки нижче й оновіть порівняння.
        </p>
      ) : (
        <>
          <details>
            <summary className="cp-note cursor-pointer">Спільних формул · {ids.length}</summary>
            <ul className="py-2">
              {ids.map((id) => {
                const formula = FORMULA_MAP[id];
                return formula ? (
                  <li key={id} className="cp-peer-row">
                    <span>{formula.title}</span>
                    {onCourse && (
                      <button
                        type="button"
                        className="ui-link"
                        onClick={() => onCourse(formula.topicId, id)}
                      >
                        До уроку
                      </button>
                    )}
                  </li>
                ) : null;
              })}
            </ul>
            {onReview && (
              <button type="button" className="ui-link text-mark" onClick={() => onReview(ids)}>
                Повторити самостійно
              </button>
            )}
          </details>
          <ReadPanel state={state}>
            {(catalog) => (
              <RoomRules
                catalog={catalog}
                live={live}
                create={create}
                target={{ kind: 'weakness', friendId: data.friend.uid, commonCount: ids.length }}
              />
            )}
          </ReadPanel>
        </>
      )}
    </section>
  );
}

function Rival({ id, ghost, ...props }: PairProps & { id: string; ghost: () => void }) {
  const state = useComparison(id);
  return (
    <ReadPanel state={state}>
      {(data) => (
        <div className="cp-stack">
          <ComparisonPanel data={data} ghost={ghost} refresh={state.refresh}>
            <SharedRoom data={data} {...props} />
          </ComparisonPanel>
        </div>
      )}
    </ReadPanel>
  );
}

export function FriendsPage({ uid, select, srs, ghost, ...props }: Props) {
  const competition = useCompetition();
  const state = useCompetitionData(competition.friends);
  const selected = state.data?.friends.find((peer) => peer.uid === uid) ?? state.data?.friends[0];
  return (
    <section className="cp-stack">
      <div className="cp-row">
        <h2 className="ui-heading text-xl">Друзі та порівняння</h2>
        <button
          type="button"
          className="ui-link text-sm"
          disabled={state.busy}
          onClick={state.refresh}
        >
          <RefreshCw size={15} />
          Оновити запити
        </button>
      </div>
      <ReadPanel state={state}>
        {(data) => (
          <div className="cp-stack">
            <div className="cp-columns cp-friends">
              <PeerList data={data} select={select} selected={selected} refresh={state.refresh} />
              {selected ? (
                <Rival
                  key={selected.uid + data.weakFormulaIds.join(',')}
                  id={selected.uid}
                  ghost={() => ghost(selected.uid)}
                  {...props}
                />
              ) : (
                <div className="cp-empty cp-block">
                  <h3 className="ui-heading text-lg">Порівняйте сильні сторони</h3>
                  <p className="cp-note">
                    Додайте друга за логіном, щоб порівняти точність за темами й серії перемог. Для
                    дуелі на слабких місцях збережіть свій список формул.
                  </p>
                </div>
              )}
            </div>
            <Weaknesses srs={srs} published={data.weakFormulaIds} refresh={state.refresh} />
          </div>
        )}
      </ReadPanel>
    </section>
  );
}
