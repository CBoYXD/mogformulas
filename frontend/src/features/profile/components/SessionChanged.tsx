import { RefreshCw } from 'lucide-react';

export function SessionChanged() {
  return (
    <main className="ui-sheet !max-w-lg space-y-5 mt-8">
      <h1 className="ui-heading text-2xl">Профіль змінився в іншій вкладці</h1>
      <p className="text-ink-2">
        Ми закрили попередню сесію. Оновіть сторінку, щоб продовжити з поточним профілем.
      </p>
      <button type="button" className="ui-btn ui-btn-primary" onClick={() => location.reload()}>
        <RefreshCw size={17} /> Оновити сторінку
      </button>
    </main>
  );
}
