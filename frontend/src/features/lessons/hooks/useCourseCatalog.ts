import { useMemo, useState } from 'react';
import { useListReturn } from '../../../hooks/useListReturn';
import type { CourseProgress } from '../../../engine/progress/lessons';
import { courseSummary, matchingCourses } from '../engine/catalog';

export function useCatalogControls() {
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [grade, setGrade] = useState<number>();
  const [compact, setCompact] = useState(false);
  const list = useListReturn('data-topic');
  return { filter, setFilter, query, setQuery, grade, setGrade, compact, setCompact, list };
}
export type CatalogControls = ReturnType<typeof useCatalogControls>;

export function useCourseCatalog(
  progress: CourseProgress,
  { filter, query, grade }: CatalogControls,
) {
  const [now] = useState(Date.now);
  const summary = useMemo(() => courseSummary(progress, now), [progress, now]);
  const matches = useMemo(
    () => matchingCourses(progress, filter, query, grade),
    [progress, filter, query, grade],
  );
  return { matches, ...summary };
}
