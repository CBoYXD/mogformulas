// Gravity and electrostatic force have the same dependence on separation.
export function inverseSquare(distance: number, gravity: boolean, sameCharge: boolean) {
  return { opposed: gravity || !sameCharge, ratio: 1 / distance ** 2 };
}

export type Connection = 'single' | 'series' | 'parallel';

export function resistorCircuit(volts: number, resistance: number, connection: Connection) {
  const second = 3;
  const equivalent =
    connection === 'series'
      ? resistance + second
      : connection === 'parallel'
        ? (second * resistance) / (second + resistance)
        : resistance;
  const current = volts / equivalent;
  return { equivalent, current, power: volts * current };
}

export function heatedResistor(initial: number, delta: number) {
  const growth = 0.004 * delta;
  return { resistance: initial * (1 + growth), percent: growth * 100 };
}

export function fieldProjection(degrees: number, force: boolean) {
  const radians = (degrees * Math.PI) / 180;
  return { radians, fraction: force ? Math.sin(radians) : Math.cos(radians) };
}
