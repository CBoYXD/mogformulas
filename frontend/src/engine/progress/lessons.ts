import type { Course } from '../../data/courses/model';

export type Section = 'explain' | 'example' | 'check' | 'formulas';

export interface Position {
  topicId: string;
  lessonId: string;
  section: Section;
  formulaId?: string;
}

export interface Review {
  due: number;
  passes: number;
  completed: number;
}

export interface CourseProgress {
  last?: Position;
  reviews: Record<string, Review>;
}

export function lessonKey(topicId: string, lessonId: string) {
  return topicId + '/' + lessonId;
}

export function completion(course: Course, progress: CourseProgress) {
  return course.lessons.filter((lesson) => progress.reviews[lessonKey(course.id, lesson.id)])
    .length;
}

export function nextReview(
  previous: Review | undefined,
  withoutHelp: boolean,
  now: number,
): Review {
  const steps = [0.25, 1, 4, 10, 21, 45];
  // Replaying an already passed lesson before it is due does not skip review intervals.
  const passes = withoutHelp
    ? (previous?.passes ?? 0) + (previous && now < previous.due ? 0 : 1)
    : 0;
  const due =
    withoutHelp && previous && now < previous.due
      ? previous.due
      : now + steps[Math.min(passes, steps.length - 1)] * 86400000;
  return { passes, due, completed: now };
}

export function completeLesson(
  progress: CourseProgress,
  place: Position,
  withoutHelp: boolean,
  now: number,
): CourseProgress {
  const key = lessonKey(place.topicId, place.lessonId);
  return {
    last: place,
    reviews: { ...progress.reviews, [key]: nextReview(progress.reviews[key], withoutHelp, now) },
  };
}
