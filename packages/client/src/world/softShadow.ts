import { CanvasTexture, CircleGeometry, DynamicDrawUsage, InstancedMesh, type Material, type Matrix4, Mesh, MeshBasicMaterial, type BufferGeometry } from 'three';

let shared: { geometry: BufferGeometry; material: Material } | null = null;
function parts() {
  if (shared) return shared;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const fade = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  fade.addColorStop(0, 'rgba(30, 34, 60, 0.6)');
  fade.addColorStop(0.55, 'rgba(30, 34, 60, 0.3)');
  fade.addColorStop(1, 'rgba(30, 34, 60, 0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 128, 128);
  return (shared = {
    geometry: new CircleGeometry(0.72, 24).rotateX(-Math.PI / 2),
    material: new MeshBasicMaterial({ map: new CanvasTexture(canvas), transparent: true, depthWrite: false }),
  });
}

/** A round soft patch on the ground, 0.72 m in radius. */
export function softShadow(): Mesh {
  const { geometry, material } = parts();
  const mesh = new Mesh(geometry, material);
  mesh.position.y = 0.05;
  mesh.renderOrder = 2;
  return mesh;
}

/** Many of them, drawn in one go. */
export function softShadows(places: readonly Matrix4[]): InstancedMesh {
  const { geometry, material } = parts();
  const mesh = new InstancedMesh(geometry, material, places.length);
  places.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.name = 'soft-shadows';
  mesh.renderOrder = 2;
  return mesh;
}

/** For `most` people who move. Drawn in one go; `count` says how many. */
export function movingShadows(most: number): InstancedMesh {
  const { geometry, material } = parts();
  const mesh = new InstancedMesh(geometry, material, most);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.name = 'moving-shadows';
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}
