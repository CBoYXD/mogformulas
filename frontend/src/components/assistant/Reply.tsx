import { memo, useEffect, useState } from 'react';
import { Check, Copy, Image as ImageIcon, Sparkles } from 'lucide-react';
import type { Exchange } from '../../services/tutor';
import { TutorText } from './TutorText';

export function Question({ text, photo }: { text: string; photo?: boolean }) {
  return (
    <div className="tutor-question">
      {photo && (
        <span className="ui-label flex items-center gap-1">
          <ImageIcon size={14} /> Фото розв’язання
        </span>
      )}
      {text}
    </div>
  );
}

export const Reply = memo(function Reply({ turn }: { turn: Exchange }) {
  const [copy, setCopy] = useState<'done' | 'error'>();
  useEffect(() => {
    if (!copy) return;
    const timer = setTimeout(() => setCopy(undefined), 2300);
    return () => clearTimeout(timer);
  }, [copy]);

  return (
    <article>
      <Question text={turn.question} photo={turn.withPhoto} />
      <div className="tutor-reply">
        <Sparkles size={17} aria-hidden="true" />
        <div>
          <TutorText text={turn.reply} />
          <button
            className="ui-link tutor-copy"
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(turn.reply);
                setCopy('done');
              } catch {
                setCopy('error');
              }
            }}
          >
            {copy === 'done' ? <Check size={14} /> : <Copy size={14} />}
            <span aria-live="polite">
              {copy === 'done'
                ? 'Скопійовано'
                : copy === 'error'
                  ? 'Виділіть текст і скопіюйте вручну'
                  : 'Копіювати відповідь'}
            </span>
          </button>
        </div>
      </div>
    </article>
  );
});
