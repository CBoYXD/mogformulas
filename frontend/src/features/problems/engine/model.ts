import type { ModeDifficulty, Subject } from '../../../types/curriculum';
import type { Rng } from '../../../engine/prng';

export interface ProblemSpec {
  id: string;
  topicId: string;
  subject: Subject;
  formulaId?: string;
  difficulty: number;
  title: string;
  questionText: string;
  promptLatex?: string;
  /** Answer as plain string/number (when `isLatex: false`) or LaTeX (when `isLatex: true`). */
  answer: string;
  isLatex?: boolean;
  /** If set, task uses numeric solve input (`terminal_ddos`) instead of 4-option MCQ. */
  numericAnswer?: string;
  distractors?: string[];
  explanation: string;
}

export interface ProblemTemplate {
  id: string;
  topicId: string;
  subject: Subject;
  minDiff?: number;
  build: (rng: Rng, difficulty: ModeDifficulty) => ProblemSpec;
}
