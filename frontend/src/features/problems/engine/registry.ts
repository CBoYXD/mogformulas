import { courseProblems } from '../../../engine/courseProblems';
import { advancedProblems } from '../../../engine/advancedProblems';
import type { ProblemTemplate } from './model';
import { algebra } from './templates/algebra';
import { functions } from './templates/functions';
import { geometry } from './templates/geometry';
import { mechanics } from './templates/mechanics';
import { heatAndElectricity } from './templates/heatAndElectricity';
import { wavesAndLight } from './templates/wavesAndLight';

// Keep the pack order stable. It determines the questions drawn from an existing session seed.
export const PROBLEM_TEMPLATES: ProblemTemplate[] = [
  ...advancedProblems,
  ...courseProblems,
  ...algebra,
  ...functions,
  ...geometry,
  ...mechanics,
  ...heatAndElectricity,
  ...wavesAndLight,
];
