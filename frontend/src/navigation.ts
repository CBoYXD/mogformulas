import type { Position } from './engine/progress/lessons';
import type { DuelPage } from './types/battle';
import { isPracticeMode, type PracticeMode } from './features/practice/types';

export type ActiveTab =
  | 'courses'
  | 'games'
  | 'progress'
  | 'curriculum'
  | 'duels'
  | 'leaderboard'
  | 'friends';

export type PrimarySection = 'play' | 'learn' | 'leaderboard' | 'friends' | 'progress';

export function primarySection(tab: ActiveTab): PrimarySection {
  if (tab === 'duels') return 'play';
  if (tab === 'courses' || tab === 'curriculum' || tab === 'games') return 'learn';
  if (tab === 'friends') return 'friends';
  if (tab === 'progress') return 'progress';
  return 'leaderboard';
}

const modes = ['blitz', 'survival', 'reactor', 'lab', 'daily'] as const;
type Mode = (typeof modes)[number] | PracticeMode;
export interface Route {
  tab: ActiveTab;
  topicId?: string;
  formulaId?: string;
  position?: Position;
  mode?: Mode;
  duelPage?: DuelPage;
  joinCode?: string;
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
      return parseRoute('#games/' + world);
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
    case 'friends':
      return { tab: 'friends' };
    case 'play':
    case 'duels':
      if (topicId === 'friends') return { tab: 'friends' };
      if (topicId === 'join' && target && /^[a-zA-Z0-9]{4,12}$/.test(target)) {
        return { tab: 'duels', joinCode: target.toUpperCase() };
      }
      if (topicId === 'online' || topicId === 'unranked' || topicId === 'history' || topicId === 'friend')
        return { tab: 'duels', duelPage: topicId };
      if (topicId === 'bots') return { tab: 'duels', duelPage: 'unranked' };
      if (topicId === 'room') return { tab: 'duels', duelPage: 'friend' };
      return { tab: 'duels' };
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
