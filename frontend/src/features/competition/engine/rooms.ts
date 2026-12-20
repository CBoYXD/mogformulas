import { FORMULA_MAP } from '../../../data/formulas';
import type { FormulaOption, RoomCatalog } from '../../../types/competition';
import type { SrsMap } from '../../../types/curriculum';
import type { RoomSettings } from '../../../types/battle';

export function formulaName(item: FormulaOption): string {
  return FORMULA_MAP[item.formulaId]?.title ?? item.stem;
}

export function filterCatalog(items: FormulaOption[], topic: string, query: string) {
  const words = query.trim().toLowerCase().split(/\s+/);
  return items.filter((item) => {
    const card = FORMULA_MAP[item.formulaId];
    if (topic && card?.topicId !== topic) return false;
    if (!query.trim()) return true;
    const text = [formulaName(item), card?.topicTitle, card?.latex, item.stem]
      .join(' ')
      .toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

/** Offers a private preview only. No learning history is copied into a room command. */
export function suggestWeaknesses(srs: SrsMap, options: FormulaOption[]) {
  const available = new Set(options.map((item) => item.formulaId));
  return Object.values(srs)
    .filter(
      (record) => available.has(record.formulaId) && record.wrongCount > 0 && record.mastery < 80,
    )
    .sort(
      (a, b) =>
        a.mastery - b.mastery || b.wrongCount - a.wrongCount || b.lastReviewedAt - a.lastReviewedAt,
    )
    .map((item) => item.formulaId);
}

export function roomError(
  settings: RoomSettings,
  catalog: RoomCatalog,
  commonCount = 0,
): string | null {
  const { seconds, rounds } = settings;
  const count = settings.kind === 'custom' ? new Set(settings.formulaIds).size : commonCount;
  if (!count)
    return settings.kind === 'custom'
      ? 'Виберіть щонайменше одну формулу.'
      : 'Спільних слабких місць ще немає.';
  if (settings.kind === 'custom') {
    if (count !== settings.formulaIds.length || count > catalog.maxRounds)
      return 'Виберіть до ' + catalog.maxRounds + ' різних формул.';
    const available = new Set(catalog.formulas.map((f) => f.formulaId));
    if (!settings.formulaIds.every((id) => available.has(id)))
      return 'Оновіть перелік доступних формул.';
  }
  const limit = Math.min(catalog.maxRounds, count);
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > limit)
    return 'Кількість раундів має бути від 1 до ' + limit + '.';
  if (!Number.isInteger(seconds) || seconds < catalog.minSeconds || seconds > catalog.maxSeconds)
    return (
      'На раунд можна відвести від ' + catalog.minSeconds + ' до ' + catalog.maxSeconds + ' секунд.'
    );
  return null;
}
