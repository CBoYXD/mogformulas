import { cardStore } from './cardStore';

const visits = cardStore('mogformulas.views.v1', (value) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined,
);

export async function visitCard(owner: string, id: string) {
  let count = 0;
  const saved = await visits.change(owner, id, (previous = 0) => {
    count = previous + 1;
    return count;
  });
  return saved ? count : undefined;
}

export const clearVisits = visits.clear;
