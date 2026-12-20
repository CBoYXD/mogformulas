import type { SrsMap } from '../../types/curriculum';
import type { PracticeMode } from '../practice/types';

export type PracticeLink = (mode: PracticeMode, selection: string) => void;
export type Ask = (question: string, id?: string, context?: string) => void;
export interface MemoryProps {
  playerId: string;
  srs: SrsMap;
  formulaId?: string;
  onAsk?: Ask;
  onCourse: (topic: string, id?: string) => void;
  onPassport: (id?: string) => void;
  onPractice: PracticeLink;
}
