import type { FormulaItem, TopicSection } from '../../types/curriculum';

export type Diagram =
  | 'anglePair'
  | 'parts'
  | 'substitution'
  | 'verification'
  | 'explore'
  | 'circle'
  | 'double'
  | 'half'
  | 'triple'
  | 'table'
  | 'sine'
  | 'inequality'
  | 'tangent'
  | 'integral'
  | 'area'
  | 'rotation'
  | 'primitive'
  | 'methods'
  | 'quadratic'
  | 'powers'
  | 'line'
  | 'log'
  | 'probability'
  | 'sequence'
  | 'numberLine'
  | 'tiles'
  | 'triangle'
  | 'polygon'
  | 'sector'
  | 'vectors'
  | 'solid'
  | 'transform'
  | 'projection'
  | 'ruler'
  | 'motion'
  | 'force'
  | 'lever'
  | 'energy'
  | 'wave'
  | 'gas'
  | 'heat'
  | 'charge'
  | 'circuit'
  | 'resistance'
  | 'flux'
  | 'lens'
  | 'decay';

export interface Question {
  prompt: string;
  /** An optional expression shown with the prompt. */
  math?: string;
  /** A value in options means a formula choice, otherwise a numeric input. */
  options?: string[];
  answer: string;
  hint: string;
  explanation: string;
  /** Only a closely matching item should affect formula mastery. */
  formulaId?: string;
}

export function choose(
  prompt: string,
  math: string,
  answer: string,
  alternatives: string[],
  hint: string,
  explanation: string,
  formulaId?: string,
): Question {
  return { prompt, math, answer, options: [answer, ...alternatives], hint, explanation, formulaId };
}

export function numeric(
  prompt: string,
  math: string,
  answer: number,
  hint: string,
  explanation: string,
  formulaId?: string,
): Question {
  return { prompt, math, answer: String(answer), hint, explanation, formulaId };
}

export type LessonStep = [description: string, latex: string];

export interface Lesson {
  id: string;
  title: string;
  /** The concrete question or idea a student can use immediately. */
  idea: string;
  rule: string;
  diagram: Diagram;
  /** Guided derivation, then a worked example. */
  why: LessonStep[];
  task: LessonStep;
  example: LessonStep[];
  memory: string;
  caution: string;
  oral: [question: string, answer: string];
  /** The last question is an independent application of the lesson. */
  quiz: Question[];
  /** Links from the reference and mistakes open this section. */
  references?: string[];
  advanced?: boolean;
}

export interface Course extends TopicSection {
  lessons: Lesson[];
  formulas: FormulaItem[];
}

export type ReviewHandler = (
  formulaId: string,
  correct: boolean,
  responseTimeMs: number,
  answer?: string,
  expected?: string,
  question?: string,
  explanation?: string,
  promptLatex?: string,
  hinted?: boolean,
) => void;

export type AskHandler = (question: string, formulaId?: string) => void;

export function refs(prefix: string, ...numbers: number[]) {
  return numbers.map((n) => prefix + n);
}

export { parseNumber, isCorrect, displayedAnswer } from '../../features/lessons/engine/quiz';

// Most short lessons have the same shape: a derivation, a worked example and two challenges.
export function lesson(
  id: string,
  title: string,
  references: string[],
  diagram: Diagram,
  task: LessonStep,
  idea: string,
  rule: string,
  why: LessonStep[],
  example: LessonStep[],
  memory: string,
  caution: string,
  oral: Lesson['oral'],
  ...quiz: Question[]
): Lesson {
  return {
    id,
    title,
    references,
    diagram,
    task,
    idea,
    rule,
    why,
    example,
    memory,
    caution,
    oral,
    quiz,
  };
}
