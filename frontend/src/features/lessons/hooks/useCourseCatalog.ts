import { useMemo, useState } from 'react';
import type { CourseProgress } from '../../../engine/progress/lessons';
import { courseSummary, matchingCourses } from '../engine/catalog';

export function useCourseCatalog(progress: CourseProgress) {
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [now] = useState(Date.now);
  const summary = useMemo(() => courseSummary(progress, now), [progress, now]);
  const matches = useMemo(
    () => matchingCourses(progress, filter, query),
    [progress, filter, query],
  );
  return { filter, setFilter, query, setQuery, matches, ...summary };
}
