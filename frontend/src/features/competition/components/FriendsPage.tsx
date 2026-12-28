import { Swords } from 'lucide-react';
import type { RoomSettings } from '../../../types/battle';
import type { Comparison } from '../../../types/competition';
import type { SrsMap } from '../../../types/curriculum';
import { useCompetition } from '../hooks/useCompetition';
import { FORMULA_MAP } from '../../../data/formulas';
import { useComparison, useCompetitionData } from '../hooks/useCompetitionData';
import { ReadPanel } from './Feedback';
import { ComparisonPanel } from './ComparisonPanel';
import { CompetitionBanner } from './CompetitionBanner';
import { PeerList } from './PeerList';
import { RoomRules } from './RoomRules';
import { Weaknesses } from './Weaknesses';
import './friends.css';

interface Props {
  uid?: string;
  select: (id: string) => void;
  create: (settings: RoomSettings) => void;
  live: boolean;
  srs: SrsMap;
  onCourse?: (topic: string, id: string) => void;
  onReview?: (ids: string[]) => void;
  onChallenge?: () => void;
}

type PairProps = Pick<Props, 'create' | 'live' | 'onCourse' | 'onReview' | 'onChallenge'>;

function SharedRoom({ data, create, live, onCourse, onReview }: PairProps & { data: Comparison }) {
  const competition = useCompetition();
  const ids = data.commonFormulaIds;
  const state = useCompetitionData(competition.catalog, ids.length > 0);
  return (
    <section className="cp-stack cp-block cp-shared">
      <h3 className="ui-heading flex items-center gap-2 text-base">
        <Swords size={18} className="text-ink-2" />
        Дуель на слабких місцях
      </h3>
      {!ids.length ? (
        <p className="cp-note">
          Поки немає спільних складних формул. Збережіть свої списки й оновіть порівняння.
        </p>
      ) : (
        <>
          <p className="cp-note">
            Добірка враховує ваші списки й останні п’ять спроб для кожної формули в дуелях.
          </p>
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

function Rival({
  id,
  weakFormulaIds,
  onChallenge,
  ...props
}: PairProps & { id: string; weakFormulaIds: string[] }) {
  const state = useComparison(id, weakFormulaIds);
  if (!state.data)
    return (
      <div className="cp-block cp-rival-status">
        <ReadPanel state={state}>{() => null}</ReadPanel>
      </div>
    );
  return (
    <ComparisonPanel
      data={state.data}
      refresh={state.refresh}
      busy={state.busy}
      onChallenge={props.live ? onChallenge : undefined}
    >
      <SharedRoom data={state.data} {...props} />
    </ComparisonPanel>
  );
}

export function FriendsPage({ uid, select, srs, ...props }: Props) {
  const competition = useCompetition();
  const state = useCompetitionData(competition.friends);
  const selected = state.data?.friends.find((peer) => peer.uid === uid) ?? state.data?.friends[0];
  return (
    <ReadPanel state={state}>
      {(data) => (
        <div className="cp-friends" data-paired={Boolean(selected)}>
          <PeerList
            data={data}
            select={select}
            selected={selected}
            refresh={state.refresh}
            busy={state.busy}
          />
          {selected ? (
            <Rival
              key={selected.uid}
              id={selected.uid}
              weakFormulaIds={data.weakFormulaIds}
              {...props}
            />
          ) : (
            <CompetitionBanner kind="friends">
              <h2>Порівняйте сильні сторони</h2>
              <p>
                Коли друг прийме запит, тут з’являться ваша точність за темами, серії перемог та
                історія дуелей.
              </p>
            </CompetitionBanner>
          )}
          <Weaknesses srs={srs} published={data.weakFormulaIds} refresh={state.refresh} />
        </div>
      )}
    </ReadPanel>
  );
}
