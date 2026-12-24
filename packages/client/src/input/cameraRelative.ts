/**
 * Turns "right / forward on the screen" into world directions for a camera turned by `yaw`.
 * At yaw 0 the camera looks north (-z). This is the only place where the camera affects movement.
 */
export function cameraRelative(right: number, forward: number, yaw: number): { x: number; z: number } {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  return { x: right * cos - forward * sin, z: -right * sin - forward * cos };
}
