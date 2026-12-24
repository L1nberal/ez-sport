/** How far the thumb can move the knob, in pixels. */
export const JOYSTICK_RADIUS = 56;
/** This share of the way does nothing, so a resting thumb does not walk. */
const DEAD_ZONE = 0.12;

/**
 * Turns a thumb offset in pixels (down is positive) into a direction with a length from 0 to 1.
 * Speed grows smoothly from the edge of the dead zone.
 */
export function joystickVector(dx: number, dy: number): { right: number; forward: number } {
  const reach = Math.hypot(dx, dy) / JOYSTICK_RADIUS;
  if (reach <= DEAD_ZONE) return { right: 0, forward: 0 };
  const length = Math.min((reach - DEAD_ZONE) / (1 - DEAD_ZONE), 1);
  const scale = length / (reach * JOYSTICK_RADIUS);
  return { right: dx * scale, forward: -dy * scale };
}

/** Keeps the knob inside its ring. */
export function knobOffset(dx: number, dy: number): { x: number; y: number } {
  const scale = Math.min(1, JOYSTICK_RADIUS / Math.max(Math.hypot(dx, dy), 1e-6));
  return { x: dx * scale, y: dy * scale };
}
