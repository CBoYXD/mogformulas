import React from 'react';
import { ArrowLeft, CheckCircle2, RotateCcw, Swords } from 'lucide-react';
import type { WorldTheme } from './worldThemes';

interface SessionResultsProps {
  theme: WorldTheme;
  correctCount: number;
  answeredCount: number;
  isPractice?: boolean;
  errors: string[];
  onReview: (ids: string[]) => void;
  onProgress: () => void;
  onExit: () => void;
  onOpenDuels: () => void;
  onPlayAgain: () => void;
}

export const SessionResults: React.FC<SessionResultsProps> = ({
  theme,
  correctCount,
  answeredCount,
  isPractice = false,
  onProgress,
  onReview,
  errors,
  onExit,
  onOpenDuels,
  onPlayAgain,
}) => {
  React.useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  const accuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;

  const stats = [
    { label: `Точність (${correctCount}/${answeredCount})`, value: `${accuracy}%` },
    { label: 'Варто повторити', value: String(errors.length) },
    { label: isPractice ? 'Розв’язано задач' : 'Відповідей', value: `${answeredCount}` },
  ];

  return (
    <div className={theme.pageBg}>
      <div className="mx-auto max-w-2xl">
        <div className={`p-5 sm:p-8 ${theme.cardBg}`}>
          <div className="flex items-center justify-between gap-3">
            <span className="ui-label">
              {isPractice ? 'Генератор задач · без очок' : 'Класика · самоперевірка'}
            </span>
            <CheckCircle2 className="h-5 w-5 shrink-0 text-good" aria-hidden="true" />
          </div>

          <h1 className="ui-title mt-3 text-2xl sm:text-3xl">
            {isPractice ? 'Тренування задач завершено' : 'Самоперевірку завершено'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-2">
            {isPractice
              ? 'Можете одразу згенерувати новий набір задач з іншими числами або перейти в дуель 1 на 1.'
              : 'Результати збережено на цьому пристрої. У розділі «Прогрес» можна переглянути помилки та план повторення.'}
          </p>

          <dl className="ui-board mt-5">
            {stats.map((stat) => (
              <div key={stat.label} className="!basis-32">
                <dt>{stat.label}</dt>
                <dd className="!text-2xl">{stat.value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-5 flex flex-wrap gap-3">
            {errors.length > 0 && (
              <button type="button" className="ui-btn ui-btn-gold" onClick={() => onReview(errors)}>
                Повторити помилки ({errors.length})
              </button>
            )}
            <button type="button" className="ui-link" onClick={onProgress}>
              Переглянути прогрес
            </button>
          </div>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              data-start="true"
              onClick={onPlayAgain}
              className="ui-btn ui-btn-primary flex-1"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {isPractice ? 'Нові задачі' : 'Ще раз'}
            </button>
            <button type="button" onClick={onOpenDuels} className="ui-btn ui-btn-secondary flex-1">
              <Swords className="h-4 w-4" aria-hidden="true" />
              До дуелей
            </button>
            <button type="button" onClick={onExit} className="ui-btn ui-btn-secondary">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Назад
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
