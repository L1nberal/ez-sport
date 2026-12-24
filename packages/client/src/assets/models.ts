import { BufferAttribute, type BufferGeometry, type Mesh } from 'three';
import { ASSETS, type AssetId } from './manifest.ts';

/** Loads a recorded model, ready for our shared materials: metres, facing +z, colours in the vertices. */
export async function loadModel(id: AssetId): Promise<BufferGeometry> {
  const { file } = ASSETS.find((a) => a.id === id)!;
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { scene } = await new GLTFLoader().loadAsync(`models/${file}`);
  let source: BufferGeometry | null = null;
  scene.traverse((object) => {
    if ((object as Mesh).isMesh) source ??= (object as Mesh).geometry;
  });
  if (!source) throw new Error(`${file} has no shape`);
  // The same layout as shapes made in code, so both can be drawn together.
  const geometry = (source as BufferGeometry).toNonIndexed();
  for (const name of ['position', 'normal', 'color']) {
    const from = geometry.getAttribute(name);
    if (!from) throw new Error(`${file} has no ${name}`);
    const values = new Float32Array(from.count * 3);
    for (let i = 0; i < from.count; i++) values.set([from.getX(i), from.getY(i), from.getZ(i)], i * 3);
    if (values.some((v) => !Number.isFinite(v))) throw new Error(`${file} is damaged`);
    geometry.setAttribute(name, new BufferAttribute(values, 3));
  }
  return geometry;
}
