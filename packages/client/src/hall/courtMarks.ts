import { COURT, type MatchState, serverOf, serviceCourt } from '@racket/shared';
import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry } from 'three';

export interface CourtMarks {
  readonly group: Group;
  /** A ring under the own character, and before a serve the court in which it has to land. */
  show(own: { readonly x: number; readonly z: number } | null, serving: MatchState | null, time: number): void;
}

export function createCourtMarks(): CourtMarks {
  // Seen through a partner who stands in front of it.
  const ring = new Mesh(new RingGeometry(0.4, 0.5, 40).rotateX(-Math.PI / 2), new MeshBasicMaterial({ depthTest: false, color: 0xfde68a, transparent: true, opacity: 0.8, depthWrite: false }));
  ring.position.y = 0.033;
  ring.renderOrder = 2;
  const area = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0xfff7cc, transparent: true, opacity: 0.2, depthWrite: false }));
  area.position.y = 0.028;
  area.renderOrder = 1;
  const group = new Group();
  group.add(ring, area);
  return {
    group,
    show(own, serving, time) {
      ring.visible = own !== null;
      if (own) {
        ring.position.x = own.x;
        ring.position.z = own.z;
      }
      area.visible = serving !== null;
      if (!serving) return;
      const { score, config } = serving;
      const turn = serverOf(score);
      const { minX, maxX, minZ, maxZ } = serviceCourt(score.ends[turn.side === 0 ? 1 : 0], turn.court, config.mode);
      area.position.x = (minX + maxX) / 2;
      area.position.z = (minZ + maxZ) / 2;
      area.scale.set(maxX - minX - COURT.line, 1, maxZ - minZ - COURT.line);
      // A slow breath, about once in two seconds.
      area.material.opacity = 0.25 + 0.07 * Math.sin(time * 3);
    },
  };
}
