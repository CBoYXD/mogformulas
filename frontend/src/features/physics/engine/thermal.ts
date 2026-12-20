/** Fixed amount of ideal gas with pV = 200 J at 300 K. Volume in litres, pressure in kPa. */
export function gasPressure(volume: number, kelvin: number) {
  return (200 * kelvin) / (300 * volume);
}

export function waterHeating(massKg: number, deltaKelvin: number) {
  return { target: 20 + deltaKelvin, heatKJ: 4.2 * massKg * deltaKelvin };
}
