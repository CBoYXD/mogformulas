import type { Position } from './engine/progress/lessons';
import type { DuelPage } from './types/battle';
import { isPracticeMode, type PracticeMode } from './features/practice/types';

export type ActiveTab = 'courses' | 'games' | 'progress' | 'curriculum' | 'duels' | 'leaderboard';

const modes = ['treasure', 'blitz', 'survival', 'reactor', 'lab', 'daily'] as const;
type Mode = (typeof modes)[number] | PracticeMode;
export interface Route {
  tab: ActiveTab;
  topicId?: string;
  formulaId?: string;
  position?: Position;
  mode?: Mode;
  duelPage?: DuelPage;
  startClassic?: boolean;
}

function isId(value?: string): value is string {
  return Boolean(value && /^[a-zA-Z0-9-]{1,90}$/.test(value));
}

export function parseRoute(hash: string, search = ''): Route {
  if (!hash) {
    const params = new URLSearchParams(search);
    if (params.get('autostart') === '1') {
      const world = params.get('world') || 'classic';
      if (world === 'classic') return { tab: 'games', startClassic: true };
      const game = world === 'sapper' ? 'reactor' : world === 'terminal' ? 'blitz' : world;
      return parseRoute('#games/' + game);
    }
  }
  const [tab, topicId, target, lessonId, section, card] = hash.replace(/^#/, '').split('/');
  switch (tab) {
    case 'curriculum':
      return { tab };
    case 'progress':
      if (topicId === 'memory' || topicId === 'collection' || topicId === 'profile')
        return isId(target) ? { tab, topicId, formulaId: target } : { tab, topicId };
      return { tab };
    case 'duels':
      if (
        topicId === 'season' ||
        topicId === 'friends' ||
        topicId === 'ghost' ||
        topicId === 'room'
      )
        return { tab, duelPage: topicId };
      return { tab };
    case 'leaderboard':
      return topicId === 'minute' ? { tab, topicId } : { tab };
    case 'courses': {
      if (!isId(topicId)) return { tab };
      if (target === 'lesson') {
        if (!isId(lessonId)) return { tab, topicId };
        const position: Position = {
          topicId,
          lessonId,
          section:
            section === 'example' || section === 'check' || section === 'formulas'
              ? section
              : 'explain',
        };
        if (isId(card)) position.formulaId = card;
        return { tab, topicId, position };
      }
      return isId(target) ? { tab, topicId, formulaId: target } : { tab, topicId };
    }
    case 'games':
      if (isPracticeMode(topicId)) {
        const route: Route = { tab, mode: topicId };
        if (isId(target)) {
          if (/^[mp]-/.test(target)) route.formulaId = target;
          else if (/^(alg|phy|geo)-/.test(target)) route.topicId = target;
        }
        return route;
      }
      return { tab, mode: modes.find((mode) => mode === topicId) };
    default:
      return { tab: 'courses' };
  }
}

export function lessonHash(next?: Position) {
  return next
    ? '#courses/' +
        [next.topicId, 'lesson', next.lessonId, next.section, next.formulaId]
          .filter(Boolean)
          .join('/')
    : '#courses';
}
