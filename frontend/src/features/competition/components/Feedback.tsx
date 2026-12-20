import type { ReactNode } from 'react';
import type { RequestState } from '../hooks/useCompetitionData';
import { RefreshCw } from 'lucide-react';

export function ReadPanel<T>({
  state,
  children,
}: {
  state: RequestState<T>;
  children: (value: T) => ReactNode;
}) {
  if (state.data !== undefined) return <div aria-busy={state.busy}>{children(state.data)}</div>;
  if (state.busy)
    return (
      <p role="status" className="cp-note">
        Завантажуємо дані…
      </p>
    );
  return (
    <div role="alert" className="ui-notice cp-row p-4">
      <p>{state.error}</p>
      <button type="button" className="ui-link" onClick={state.refresh}>
        <RefreshCw size={15} /> Спробувати ще раз
      </button>
    </div>
  );
}

export function Notice({ notice }: { notice?: { text: string; error: boolean } }) {
  return notice ? (
    <p
      className={notice.error ? 'text-bad text-sm' : 'text-good text-sm'}
      role={notice.error ? 'alert' : 'status'}
    >
      {notice.text}
    </p>
  ) : null;
}
