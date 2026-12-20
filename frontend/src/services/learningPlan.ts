import { TOPICS } from '../data/topics';
import type { Plan } from '../engine/progress/plan';
import { learningKey } from './learningKey';

const KEY = 'mogformulas.plan.v1';
export function loadPlan(playerId?: string): Plan {
  const fallback = { goal: 10, topic: '' };
  try {
    const plan = JSON.parse(localStorage.getItem(learningKey(KEY, playerId)) ?? 'null');
    if (!plan) return fallback;
    return {
      goal: [5, 10, 15, 20].includes(plan.goal) ? plan.goal : 10,
      topic: TOPICS.some((t) => t.id === plan.topic) ? plan.topic : '',
    };
  } catch {
    return fallback;
  }
}
export function savePlan(plan: Plan, playerId?: string) {
  try {
    localStorage.setItem(learningKey(KEY, playerId), JSON.stringify(plan));
  } catch {
    /* Use in-memory settings. */
  }
}
export function resetPlan(playerId?: string) {
  try {
    localStorage.removeItem(learningKey(KEY, playerId));
  } catch {
    /* Storage blocked. */
  }
}
