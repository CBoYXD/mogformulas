import type { Diagram } from '../../../data/courses/model';
import { AnglePair } from '../../../components/courses/AnglePair';
import { ExploreLab } from '../../../components/courses/ExploreLab';
import {
  PartsLab,
  SubstitutionLab,
  VerificationLab,
} from '../../../components/courses/StrategyLab';
import { ReductionLab } from '../../../components/courses/ReductionLab';
import { AngleLab } from '../../../components/courses/AngleLab';
import { CalculusLab } from '../../../components/courses/CalculusLab';
import { AlgebraLab } from '../../../components/courses/AlgebraLab';
import { GeometryLab } from '../../../components/courses/GeometryLab';
import { PhysicsLab } from '../../../components/courses/PhysicsLab';

export function Lab({ diagram, lessonId }: { diagram: Diagram; lessonId: string }) {
  if (lessonId === 'reduction') return <ReductionLab />;
  switch (diagram) {
    case 'parts':
      return <PartsLab />;
    case 'substitution':
      return <SubstitutionLab />;
    case 'verification':
      return <VerificationLab lessonId={lessonId} />;
    case 'anglePair':
      return <AnglePair lessonId={lessonId} />;
    case 'explore':
      return <ExploreLab lessonId={lessonId} />;
    case 'circle':
    case 'double':
    case 'triple':
    case 'half':
    case 'table':
    case 'sine':
    case 'inequality':
      return <AngleLab type={diagram} />;
    case 'integral':
    case 'area':
    case 'rotation':
    case 'methods':
    case 'tangent':
    case 'primitive':
      return <CalculusLab type={diagram} />;
    case 'tiles':
    case 'powers':
    case 'log':
    case 'line':
    case 'quadratic':
    case 'sequence':
    case 'numberLine':
    case 'probability':
      return <AlgebraLab type={diagram} lessonId={lessonId} />;
    case 'triangle':
    case 'projection':
    case 'sector':
    case 'polygon':
    case 'vectors':
    case 'transform':
    case 'solid':
      return <GeometryLab type={diagram} lessonId={lessonId} />;
    default:
      return <PhysicsLab type={diagram} lessonId={lessonId} />;
  }
}
