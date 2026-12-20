import type { SessionType, SrsMap } from '../../types/curriculum';

export interface FormulaActions {
  onCourse: (topicId: string, formulaId?: string) => void;
  onAsk?: (question: string, formulaId: string) => void;
  onRecall?: (formulaId: string) => void;
  onPassport?: (formulaId: string) => void;
}
export interface CurriculumViewProps extends FormulaActions {
  playerId?: string;
  selectedTopicIds: string[];
  onChangeSelectedTopics: (ids: string[]) => void;
  onStartWithTopics: (topicIds: string[], sessionType: SessionType) => void;
  srs: SrsMap;
  onFlashcardReview: (formulaId: string, known: boolean) => void;
}
