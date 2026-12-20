export interface TreasureLinks {
  onReview?: (ids: string[]) => void;
  onCourse?: (topicId: string, formulaId: string) => void;
  onAsk?: (question: string, id?: string, context?: string) => void;
}
