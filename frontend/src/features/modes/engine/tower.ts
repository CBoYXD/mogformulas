export interface TowerFloor {
  floor: number;
  x: number; // left percentage 0..100
  width: number; // percentage 8..54
  perfect: boolean;
  hue: string;
}

export interface TowerDropOutcome {
  landed: boolean;
  perfect: boolean;
  newFloor: TowerFloor | null;
  pointsAwarded: number;
  overlapRatio: number;
  message: string;
}

const TOWER_HUES = ['#6366F1', '#8B5CF6', '#EC4899', '#F59E0B', '#10B981', '#0EA5E9'];

export function createInitialTower(): TowerFloor[] {
  return [
    {
      floor: 0,
      x: 25,
      width: 50,
      perfect: true,
      hue: '#475569',
    },
  ];
}

/**
 * Computes exact block stacking overlap on top of the previous floor.
 * Perfect alignment within 3.5% snaps cleanly and preserves width with max bonus!
 */
export function evaluateTowerDrop(
  prevFloor: TowerFloor,
  movingX: number,
  movingWidth: number,
): TowerDropOutcome {
  const nextFloorNum = prevFloor.floor + 1;
  const hue = TOWER_HUES[nextFloorNum % TOWER_HUES.length];

  const offset = Math.abs(movingX - prevFloor.x);
  if (offset <= 3.5) {
    return {
      landed: true,
      perfect: true,
      newFloor: {
        floor: nextFloorNum,
        x: prevFloor.x,
        width: Math.min(52, prevFloor.width),
        perfect: true,
        hue,
      },
      pointsAwarded: 190,
      overlapRatio: 1,
      message: `ІДЕАЛЬНЕ СУМІЩЕННЯ! Поверх #${nextFloorNum} (+190 очок)`,
    };
  }

  const left = Math.max(prevFloor.x, movingX);
  const right = Math.min(prevFloor.x + prevFloor.width, movingX + movingWidth);
  const overlapWidth = right - left;

  if (overlapWidth < 7) {
    return {
      landed: false,
      perfect: false,
      newFloor: null,
      pointsAwarded: 0,
      overlapRatio: 0,
      message: 'ПРОМАХ! Блок зірвався з вежі — висота не зросла.',
    };
  }

  const overlapRatio = Number((overlapWidth / prevFloor.width).toFixed(2));
  const pointsAwarded = Math.round(70 + overlapRatio * 90);
  // Keep minimum playable width of 16% so later floors stay fun and fair
  const safeWidth = Math.max(16, Number(overlapWidth.toFixed(1)));
  const clampedX = Math.max(4, Math.min(100 - safeWidth - 4, Number(left.toFixed(1))));

  return {
    landed: true,
    perfect: false,
    newFloor: {
      floor: nextFloorNum,
      x: clampedX,
      width: safeWidth,
      perfect: false,
      hue,
    },
    pointsAwarded,
    overlapRatio,
    message: `Поверх #${nextFloorNum} закріплено (${Math.round(overlapRatio * 100)}% опори, +${pointsAwarded} очок)`,
  };
}
