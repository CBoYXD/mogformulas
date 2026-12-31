export interface Curve {
  label: string;
  evaluate: (x: number) => number;
  note: string;
  radians?: boolean;
  integer?: boolean;
  kind?: 'derivative' | 'primitive';
  poles?: number[];
  endpoints?: number[];
  vertical?: number;
  holes?: [number, number][];
  initial?: number;
  positive?: boolean;
  input?: string;
  min?: number;
  max?: number;
  bottom?: number;
  top?: number;
  companion?: Curve;
  showBoth?: boolean;
}

export function curve(
  label: string,
  evaluate: Curve['evaluate'],
  note: string,
  options?: Partial<Curve>,
): Curve {
  return { label, evaluate, note, ...options };
}

export function trig(label: string, evaluate: Curve['evaluate'], note: string, poles?: number[]) {
  return curve(label, evaluate, note, { radians: true, poles, initial: Math.PI / 4 });
}

export function relation(
  label: string,
  input: string,
  evaluate: Curve['evaluate'],
  note: string,
  options?: Partial<Curve>,
) {
  return curve(label, evaluate, note, { positive: true, input, ...options });
}

export const derivative = (label: string, evaluate: Curve['evaluate'], poles?: number[]) =>
  curve('Похідна  ' + label, evaluate, '', { poles, kind: 'derivative' });
export const primitive = (label: string, evaluate: Curve['evaluate'], poles?: number[]) =>
  curve('Первісна  ' + label, evaluate, '', { poles, kind: 'primitive' });
