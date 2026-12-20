export function lensImage(focal: number, distance: number) {
  return (focal * distance) / (distance - focal);
}

export function thinLens(focal: number, distanceInFocalLengths: number) {
  const distance = distanceInFocalLengths * focal;
  const image = lensImage(focal, distance);
  return { distance, image, magnification: image / distance };
}
