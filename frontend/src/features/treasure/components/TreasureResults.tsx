import { BookOpen, Check, Coins, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { answerExplanation, scoreLabel } from '../../../engine/games/engine';
import { treasureGold } from '../../../engine/games/rewards';
import { TREASURE_GOAL, type TreasureState } from '../../../engine/games/treasure';
import { FitFormula } from '../../../components/FitFormula';
import { Illustration } from '../../../components/games/Illustrations';
import { GameActions, PlayFrame, type RunProps } from '../../../components/games/PlayFrame';
import type { TreasureLinks } from '../types';

export function TreasureResults({
  state,
  previous,
  onExit,
  onReplay,
  onCourse,
  onReview,
  onAsk,
}: Pick<RunProps, 'previous' | 'onExit' | 'onReplay'> &
  TreasureLinks & {
    state: TreasureState;
  }) {
  const {
    misses,
    correct,
    answered,
    waves,
    loot: { score },
  } = state;
  const unresolved = misses.filter(({ fixed }) => !fixed);
  const early = state.phaseAt < state.end;
  const gold = treasureGold(score);
  const record = score > previous.treasure;
  return (
    <PlayFrame mode="treasure" onExit={onExit}>
      <div className="mg-results vault-results">
        <div className="mg-poster">
          <Illustration
            mode="treasure"
            skin={previous.skin}
            badge={previous.badge}
            fullness={Math.min(1, score / 500)}
          />
        </div>
        <h2 className="ui-title">{early ? 'Завдання в наборі закінчилися' : 'Час вийшов'}</h2>
        <p className="mg-result-value">{scoreLabel('treasure', score)}</p>
        {(gold > 0 || record) && (
          <div className="mg-actions">
            {gold > 0 && (
              <strong className="mg-inline text-mark">
                <Coins size={18} />+{gold} до гаманця
              </strong>
            )}
            {record && (
              <span className="mg-inline text-good">
                <Trophy size={16} />
                Новий рекорд
              </span>
            )}
          </div>
        )}
        {answered > 0 && (
          <p>
            Правильних відповідей — {correct} з {answered} · Зборів — {waves}
            {misses.length > 0 && ' · Виправлено — ' + (misses.length - unresolved.length)}
          </p>
        )}
        {!waves && correct < TREASURE_GOAL && (
          <p>Три правильні відповіді відкривають збір скарбів.</p>
        )}
        {state.cursor < state.deck.length && (
          <p>Натисніть «Зіграти ще раз», щоб продовжити з наступного завдання.</p>
        )}
        <GameActions onExit={onExit} onReplay={onReplay} />
        {misses.length > 0 && (
          <section className="mg-misses">
            <div className="mg-topline">
              <h3 className="ui-heading">Розбір помилок · {misses.length}</h3>
              {onReview && unresolved.length > 0 && (
                <button
                  className="ui-link text-mark"
                  type="button"
                  onClick={() => onReview(unresolved.map(({ card }) => card.formula.id))}
                >
                  <RotateCcw size={15} />
                  Повторити невивчені · {unresolved.length}
                </button>
              )}
            </div>
            {misses.map(({ card, picks, fixed }) => (
              <details className="ui-panel" key={card.formula.id}>
                <summary>
                  {card.title}{' '}
                  {fixed && (
                    <span className="text-good">
                      <Check size={16} />
                      Виправлено
                    </span>
                  )}
                </summary>
                {picks.map((answer, index) => (
                  <div key={index} className="text-bad">
                    {index === 0 ? 'Ваш вибір' : 'Друга спроба'}
                    <FitFormula latex={answer} displayMode />
                  </div>
                ))}
                <div className="text-good">
                  Правильно
                  <FitFormula latex={card.correct} displayMode />
                </div>
                <p>{answerExplanation(card, picks.at(-1))}</p>
                <footer className="mg-inline">
                  {onCourse && (
                    <button
                      type="button"
                      className="ui-link"
                      onClick={() => onCourse(card.formula.topicId, card.formula.id)}
                    >
                      <BookOpen size={16} />
                      До уроку
                    </button>
                  )}
                  {onAsk && (
                    <button
                      type="button"
                      className="ui-link text-mark"
                      onClick={() =>
                        onAsk(
                          'Чому моя відповідь хибна? Як запам’ятати цю формулу?',
                          card.formula.id,
                          [
                            card.title,
                            'Мій вибір: ' + picks.at(-1),
                            'Правильно: ' + card.correct,
                          ].join('\n'),
                        )
                      }
                    >
                      <Sparkles size={16} />
                      Пояснити помилку
                    </button>
                  )}
                </footer>
              </details>
            ))}
          </section>
        )}
      </div>
    </PlayFrame>
  );
}
