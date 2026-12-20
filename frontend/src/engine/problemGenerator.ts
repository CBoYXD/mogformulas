// Public exercise API used by classic practice and the review journal.
export type { ProblemSpec, ProblemTemplate } from '../features/problems/engine/model';
export { PROBLEM_TEMPLATES } from '../features/problems/engine/registry';
export { generateProblemTasks } from '../features/problems/engine/session';
export { specToGameTask } from '../features/problems/engine/task';
