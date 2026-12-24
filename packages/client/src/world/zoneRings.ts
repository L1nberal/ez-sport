import { CAMPUS } from '@racket/shared';
import { Color, CylinderGeometry, DoubleSide, Group, type IUniform, Mesh, RingGeometry, ShaderMaterial } from 'three';
import { PALETTE } from './palette.ts';
import type { Animate } from './stage.ts';

/** Softly pulsing circles in front of every arena and stall. */
export function buildZoneRings(): { group: Group; animate: Animate } {
  const group = new Group();
  group.name = 'zone-rings';
  const time: IUniform<number> = { value: 0 };
  for (const zone of CAMPUS.zones) {
    const radius = zone.radius - 0.5;
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: { time, color: { value: new Color(PALETTE[zone.id]) }, radius: { value: radius } },
      vertexShader: /* glsl */ `
        varying vec3 vPlace;
        void main() {
          vPlace = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float time, radius;
        uniform vec3 color;
        varying vec3 vPlace;
        void main() {
          float pulse = 0.5 + 0.5 * sin(time * 2.2);
          float d = length(vPlace.xz);
          float alpha;
          if (vPlace.y > 0.001) {
            alpha = pow(clamp(1.0 - vPlace.y / 0.9, 0.0, 1.0), 2.2) * (0.3 + 0.18 * pulse);
          } else {
            float edge = smoothstep(radius - 0.24, radius - 0.18, d);
            float wave = fract(time * 0.35);
            float ripple = smoothstep(0.35, 0.0, abs(d - radius * wave)) * (1.0 - wave) * 0.35;
            float dash = smoothstep(-0.2, 0.2, sin(atan(vPlace.z, vPlace.x) * 14.0 + time * 0.8));
            float inner = smoothstep(0.07, 0.03, abs(d - radius + 0.5)) * dash * 0.65;
            alpha = max(max(edge * (0.72 + 0.2 * pulse), inner), ripple + 0.06);
          }
          gl_FragColor = vec4(color * 1.1, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const ring = new Mesh(new RingGeometry(0.01, radius, 72, 1).rotateX(-Math.PI / 2), material);
    const wall = new Mesh(new CylinderGeometry(radius, radius, 0.9, 72, 1, true).translate(0, 0.4501, 0), material);
    ring.position.set(zone.x, 0.045, zone.z);
    wall.position.copy(ring.position);
    ring.renderOrder = 1;
    wall.renderOrder = 3;
    group.add(ring, wall);
  }
  return { group, animate: (now) => void (time.value = now) };
}
