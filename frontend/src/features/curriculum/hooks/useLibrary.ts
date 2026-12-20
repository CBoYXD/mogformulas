import { useMemo, useState } from 'react';
import { CORE_FORMULAS } from '../../../data/curatedCatalog';
import type { TopicSection } from '../../../types/curriculum';
import {
  searchFormulas,
  topicBranches,
  type GradeFilter,
  type SubjectFilter,
} from '../engine/catalog';

export function useLibrary() {
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<SubjectFilter>('all');
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');
  const [topic, openTopic] = useState<TopicSection | null>(null);
  const branches = useMemo(
    () => topicBranches(subjectFilter, gradeFilter),
    [subjectFilter, gradeFilter],
  );
  const searchResults = useMemo(
    () =>
      search.trim() ? searchFormulas(CORE_FORMULAS, search, subjectFilter, gradeFilter) : null,
    [search, subjectFilter, gradeFilter],
  );
  return {
    search,
    setSearch,
    subjectFilter,
    setSubjectFilter,
    gradeFilter,
    setGradeFilter,
    topic,
    openTopic,
    branches,
    searchResults,
  };
}
