import { notationMatcher } from '../../../engine/notationSearch';
import { COURSES, resolvePosition } from '../../../data/courses/curriculum';
import type { Course } from '../../../data/courses/model';
import {
  completion,
  lessonKey,
  type CourseProgress,
  type Position,
} from '../../../engine/progress/lessons';

type Match = { course: Course; position: Position; detail?: string };

function findCourse(
  course: Course,
  query: string,
  progress: CourseProgress,
  byNotation: (latex: string) => boolean,
): Match | undefined {
  const first =
    course.lessons.find((l) => !progress.reviews[lessonKey(course.id, l.id)]) ?? course.lessons[0];
  if (!first) return;
  const position: Position = { topicId: course.id, lessonId: first.id, section: 'explain' };
  if (!query || course.title.toLocaleLowerCase('uk').includes(query)) return { course, position };
  const lesson = course.lessons.find((l) => l.title.toLocaleLowerCase('uk').includes(query));
  if (lesson)
    return { course, position: { ...position, lessonId: lesson.id }, detail: lesson.title };
  const card = course.formulas.find(
    (f) => (f.title + ' ' + f.latex).toLocaleLowerCase('uk').includes(query) || byNotation(f.latex),
  );
  if (card) {
    const related = course.lessons.find((l) => l.references?.includes(card.id));
    return {
      course,
      position: {
        ...position,
        lessonId: related?.id ?? first.id,
        section: 'formulas',
        formulaId: card.id,
      },
      detail: card.title,
    };
  }
  if (course.description.toLocaleLowerCase('uk').includes(query)) return { course, position };
}

// A course may span several grades even if not every grade introduces a new formula.
export function coversGrade(course: Course, grade: number) {
  const [from, to = from] = course.grades.match(/\d+/g)?.map(Number) ?? [];
  return grade >= from && grade <= to;
}

export function matchingCourses(
  progress: CourseProgress,
  filter: string,
  query: string,
  grade?: number,
) {
  const text = query.trim().toLocaleLowerCase('uk');
  const byNotation = notationMatcher(text);
  return COURSES.filter((course) => grade === undefined || coversGrade(course, grade))
    .filter(
      (course) =>
        filter === 'all' ||
        course.subject === filter ||
        (filter === 'started' &&
          (completion(course, progress) > 0 || progress.last?.topicId === course.id)),
    )
    .map((course) => findCourse(course, text, progress, byNotation))
    .filter((match): match is Match => !!match);
}

export function courseSummary(progress: CourseProgress, now: number) {
  const last = resolvePosition(progress.last);
  const pending = last?.course.lessons.filter(
    (l) => !progress.reviews[lessonKey(last.course.id, l.id)],
  );
  const upcoming =
    (last &&
      pending?.find(
        (l) => last.course.lessons.indexOf(l) > last.course.lessons.indexOf(last.lesson),
      )) ||
    pending?.[0];
  const completedLast =
    last &&
    progress.last?.section === 'check' &&
    progress.reviews[lessonKey(last.course.id, last.lesson.id)];
  const resumeLesson = completedLast ? upcoming : last?.lesson;
  const resume =
    last && completedLast && upcoming
      ? { topicId: last.course.id, lessonId: upcoming.id, section: 'explain' as const }
      : progress.last;
  const due = COURSES.flatMap((c) =>
    c.lessons.map((l) => ({
      course: c,
      lesson: l,
      review: progress.reviews[lessonKey(c.id, l.id)],
    })),
  )
    .filter((entry) => entry.review?.due <= now)
    .sort((a, b) => a.review.due - b.review.due);
  const completed = COURSES.reduce((sum, c) => sum + completion(c, progress), 0);
  const total = COURSES.reduce((sum, c) => sum + c.lessons.length, 0);
  const reviewing = due[0];
  return { last, resumeLesson, resume, due, completed, total, reviewing };
}
