import { Color, Group, HalfFloatType, Mesh, MeshBasicMaterial, PlaneGeometry, type Texture, WebGLRenderTarget } from 'three';
import { box, Shapes } from '../world/stage.ts';

export interface CityWindow {
  readonly group: Group;
  /** What is outside. */
  show(picture: Texture, brightness: number): void;
}

/** A picture of the city as large as the window, drawn once. */
export const cityTarget = (width: number): WebGLRenderTarget => new WebGLRenderTarget(width, Math.round(width / CITY_ASPECT), { type: HalfFloatType, samples: 4 });
export const CITY_ASPECT = 2.6;

/** A wall of glass at one end of the hall, with the city behind it. */
export function buildCityWindow(width: number, height: number, sill: number): CityWindow {
  const outside = new MeshBasicMaterial({ color: 0xffffff });
  const pane = new Mesh(new PlaneGeometry(width, width / CITY_ASPECT), outside);
  pane.position.y = sill + height / 2;
  pane.position.z = -0.25;
  const bars = new Shapes();
  const thick = 0.16;
  const middle = sill + height / 2;
  for (const y of [sill, sill + height * 0.62, sill + height]) bars.add(box(width, thick, 0.22, 0.03), 0x2f5d50, { y });
  const columns = 6;
  for (let i = 0; i <= columns; i++) bars.add(box(thick, height, 0.26, 0.03), 0x2f5d50, { x: -width / 2 + (width * i) / columns, y: middle });
  const group = bars.build('city-window', false);
  group.add(pane);
  const tint = new Color();
  return {
    group,
    show(picture, brightness) {
      const first = outside.map === null;
      outside.map = picture;
      outside.color = tint.setScalar(brightness);
      if (first) outside.needsUpdate = true;
    },
  };
}
