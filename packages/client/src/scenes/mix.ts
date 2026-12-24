export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** The shorter way round. */
export function mixAngle(a: number, b: number, t: number): number {
  let difference = b - a;
  if (difference > Math.PI) difference -= Math.PI * 2;
  if (difference < -Math.PI) difference += Math.PI * 2;
  return a + difference * t;
}
