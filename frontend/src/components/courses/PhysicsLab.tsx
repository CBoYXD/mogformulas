import { Ruler } from '../../features/physics/components/Ruler';
import { Motion } from '../../features/physics/components/Motion';
import { Force } from '../../features/physics/components/Force';
import { InverseSquare } from '../../features/physics/components/InverseSquare';
import { Lever } from '../../features/physics/components/Lever';
import { Energy } from '../../features/physics/components/Energy';
import { Wave } from '../../features/physics/components/Wave';
import { Gas } from '../../features/physics/components/Gas';
import { Heat } from '../../features/physics/components/Heat';
import { Circuit } from '../../features/physics/components/Circuit';
import { Resistance } from '../../features/physics/components/Resistance';
import { Magnetic } from '../../features/physics/components/Magnetic';
import { Lens } from '../../features/physics/components/Lens';
import { Decay } from '../../features/physics/components/Decay';
export { lensImage } from '../../features/physics/engine/optics';

export type PhysicsDiagram =
  | 'ruler'
  | 'motion'
  | 'force'
  | 'charge'
  | 'lever'
  | 'energy'
  | 'wave'
  | 'gas'
  | 'heat'
  | 'circuit'
  | 'resistance'
  | 'flux'
  | 'lens'
  | 'decay';
export function PhysicsLab({ type, lessonId }: { type: PhysicsDiagram; lessonId: string }) {
  switch (type) {
    case 'ruler':
      return <Ruler />;
    case 'motion':
      return <Motion />;
    case 'force':
      return <Force />;
    case 'charge':
      return <InverseSquare gravity={lessonId === 'gravity'} />;
    case 'lever':
      return <Lever />;
    case 'energy':
      return <Energy />;
    case 'wave':
      return <Wave />;
    case 'gas':
      return <Gas />;
    case 'heat':
      return <Heat />;
    case 'circuit':
      return <Circuit />;
    case 'resistance':
      return <Resistance />;
    case 'flux':
      return <Magnetic force={lessonId === 'magnetic-force'} />;
    case 'lens':
      return <Lens />;
    case 'decay':
      return <Decay />;
  }
}
