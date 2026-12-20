export function rulerReading(divisions: number, mark: number) {
  const step = 20 / divisions;
  return { step, value: 10 + step * mark };
}

export function acceleratedMotion(start: number, acceleration: number, seconds: number) {
  const speed = start + acceleration * seconds;
  // The signed area under v(t) includes any motion in the opposite direction.
  return { speed, displacement: ((start + speed) * seconds) / 2 };
}

export function oppositeForces(left: number, right: number, mass: number) {
  const total = right - left;
  return { total, acceleration: total / mass };
}

export function leverMoments(leftArm: number, rightArm: number, rightForce: number) {
  const leftMoment = 6 * leftArm;
  const rightMoment = rightForce * rightArm;
  return { leftMoment, rightMoment, delta: leftMoment - rightMoment };
}

/** The example starts at rest at 10 m and uses g ≈ 10 m/s². */
export function fallingBody(mass: number, height: number) {
  const potential = mass * 10 * height;
  const kinetic = mass * 10 * (10 - height);
  return { potential, kinetic, total: potential + kinetic };
}

export function waveMotion(frequency: number, phase: number) {
  const wavelength = 12 / frequency;
  return {
    wavelength,
    period: 1 / frequency,
    amplitudeAt: (x: number) => Math.sin(2 * Math.PI * (x / wavelength - phase)),
  };
}
