import { createContext, useContext } from 'react';
import { createCompetitionClient } from '../../../services/competition';

export const CompetitionContext = createContext(createCompetitionClient());
export function useCompetition() {
  return useContext(CompetitionContext);
}
