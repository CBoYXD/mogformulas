import {
  useCatalogControls,
  type CatalogControls,
} from '../../features/lessons/hooks/useCourseCatalog';
import { Catalog } from './Catalog';
import { Reader } from './Reader';
import { useCourseReader, type CourseRoute } from '../../features/lessons/hooks/useCourseReader';
import type { AskHandler, ReviewHandler } from '../../data/courses/model';
import './courses.css';

interface CoursesViewProps extends CourseRoute {
  navigationId?: number;
  onPractice: (topicId: string, kind: 'training' | 'practice') => void;
  onAsk: AskHandler;
  onRecall?: (formulaId: string) => void;
  onReview?: ReviewHandler;
}

function Courses(props: CoursesViewProps & { controls: CatalogControls }) {
  const { onAsk, onRecall, onReview, onPractice } = props;
  const { current, place, progress, show, onComplete, limited, view, level, changeLevel } =
    useCourseReader(props);

  return (
    <main ref={view} tabIndex={-1} className="ui-sheet cr" data-testid="courses">
      {limited && (
        <p role="status" className="ui-alert">
          Браузер не дозволив зберегти прогрес. Зміни діятимуть до закриття курсів.
        </p>
      )}
      {current && place ? (
        <Reader
          {...current}
          place={place}
          progress={progress}
          show={show}
          onPractice={onPractice}
          onAsk={onAsk}
          onReview={onReview}
          onRecall={onRecall}
          onComplete={onComplete}
          level={level}
          changeLevel={changeLevel}
        />
      ) : (
        <Catalog controls={props.controls} progress={progress} show={show} />
      )}
    </main>
  );
}

export function CoursesView(props: CoursesViewProps) {
  // Browser history can remount the reader while we keep the current catalog selection.
  const controls = useCatalogControls();
  return (
    <Courses
      {...props}
      controls={controls}
      key={JSON.stringify([props.playerId, props.navigationId, props.topicId, props.formulaId])}
    />
  );
}

export default CoursesView;
