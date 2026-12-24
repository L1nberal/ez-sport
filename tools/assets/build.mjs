// Turns the chosen models of the Kenney packs into small files for the game:
//   node tools/assets/build.mjs <folder of the unpacked Car Kit> <folder of the unpacked Watercraft Kit>
// Everything becomes one mesh in metres that faces +z, with colours in the vertices instead of a texture.
// The packs themselves are not kept in the repository. They are CC0: kenney.nl/assets
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';

const [cars, boats] = process.argv.slice(2);
if (!cars || !boats) throw new Error('Give the folders of the Car Kit and the Watercraft Kit');
const OUT = new URL('../../packages/client/public/models/', import.meta.url);
/** Output name, pack, file inside the pack, size factor. */
const CHOSEN = [
  ['taxi', cars, 'taxi', 1.6],
  ['sedan', cars, 'sedan', 1.65],
  ['suv', cars, 'suv', 1.65],
  ['van', cars, 'van', 1.7],
  ['hatchback', cars, 'hatchback-sports', 1.5],
  ['river-boat', boats, 'boat-house-b', 2.5],
  ['ferry', boats, 'boat-tug-a', 3],
];

/** Pixels of an 8-bit PNG without interlacing. */
function readPng(file) {
  const bytes = readFileSync(file);
  const [width, height, depth, type, , , interlace] = [bytes.readUInt32BE(16), bytes.readUInt32BE(20), ...bytes.subarray(24, 29)];
  const channels = { 2: 3, 3: 1, 6: 4 }[type];
  if (depth !== 8 || !channels || interlace) throw new Error(`Cannot read ${file}`);
  let palette;
  const data = [];
  for (let at = 8; at < bytes.length; ) {
    const length = bytes.readUInt32BE(at);
    const name = bytes.toString('latin1', at + 4, at + 8);
    const body = bytes.subarray(at + 8, at + 8 + length);
    if (name === 'PLTE') palette = body;
    if (name === 'IDAT') data.push(body);
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(data));
  const row = width * channels;
  const pixels = Buffer.alloc(row * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const left = x >= channels ? pixels[y * row + x - channels] : 0;
      const up = y > 0 ? pixels[(y - 1) * row + x] : 0;
      const corner = x >= channels && y > 0 ? pixels[(y - 1) * row + x - channels] : 0;
      const p = left + up - corner;
      const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
      const guess = [0, left, up, (left + up) >> 1, a <= b && a <= c ? left : b <= c ? up : corner][filter];
      pixels[y * row + x] = raw[y * (row + 1) + 1 + x] + guess;
    }
  }
  return (u, v) => {
    const x = Math.min(width - 1, Math.max(0, Math.floor(u * width)));
    const y = Math.min(height - 1, Math.max(0, Math.floor(v * height)));
    const at = (y * width + x) * channels;
    return palette ? [...palette.subarray(pixels[at] * 3, pixels[at] * 3 + 3)] : [...pixels.subarray(at, at + 3)];
  };
}

const linear = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const KINDS = { 5121: ['readUInt8', 1], 5123: ['readUInt16LE', 2], 5125: ['readUInt32LE', 4], 5126: ['readFloatLE', 4] };

function readModel(file, colourAt, factor) {
  const bytes = readFileSync(file);
  const jsonLength = bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength));
  const binary = bytes.subarray(28 + jsonLength);
  const read = (index) => {
    const a = gltf.accessors[index];
    const view = gltf.bufferViews[a.bufferView];
    const [method, size] = KINDS[a.componentType];
    const width = SIZES[a.type];
    const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const step = view.byteStride ?? width * size;
    return Array.from({ length: a.count }, (_, i) => Array.from({ length: width }, (_, k) => binary[method](start + i * step + k * size)));
  };
  const vertices = [];
  const indices = [];
  const seen = new Map();
  const visit = (index, offset) => {
    const node = gltf.nodes[index];
    if (node.rotation || node.scale || node.matrix) throw new Error(`${file}: only moved parts are supported`);
    const at = offset.map((v, i) => v + (node.translation?.[i] ?? 0));
    for (const part of node.mesh === undefined ? [] : gltf.meshes[node.mesh].primitives) {
      const [positions, normals, uvs] = [part.attributes.POSITION, part.attributes.NORMAL, part.attributes.TEXCOORD_0].map(read);
      for (const [i] of read(part.indices)) {
        const vertex = [
          ...positions[i].map((v, k) => (v + at[k]) * factor),
          ...normals[i].map((v) => Math.round(v * 127)),
          ...colourAt(...uvs[i]).map((c) => Math.round(linear(c) * 65535)),
        ];
        const key = vertex.map((v) => v.toFixed(3)).join();
        if (!seen.has(key)) {
          seen.set(key, vertices.length);
          vertices.push(vertex);
        }
        indices.push(seen.get(key));
      }
    }
    for (const child of node.children ?? []) visit(child, at);
  };
  for (const root of gltf.scenes[gltf.scene ?? 0].nodes) visit(root, [0, 0, 0]);
  return { vertices, indices };
}

function writeModel(name, { vertices, indices }) {
  const count = vertices.length;
  const [position, normal, colour, index] = [Buffer.alloc(count * 12), Buffer.alloc(count * 4), Buffer.alloc(count * 8), Buffer.alloc(Math.ceil(indices.length / 2) * 4)];
  vertices.forEach((v, i) => {
    for (let k = 0; k < 3; k++) {
      position.writeFloatLE(v[k], i * 12 + k * 4);
      normal.writeInt8(v[3 + k], i * 4 + k);
      colour.writeUInt16LE(v[6 + k], i * 8 + k * 2);
    }
    colour.writeUInt16LE(65535, i * 8 + 6);
  });
  indices.forEach((v, i) => index.writeUInt16LE(v, i * 2));
  const column = (k) => vertices.map((v) => Math.fround(v[k]));
  let offset = 0;
  const parts = [position, normal, colour, index];
  const bufferViews = parts.map((part, i) => {
    const view = { buffer: 0, byteOffset: offset, byteLength: part.length, ...(i < 3 ? { byteStride: [12, 4, 8][i], target: 34962 } : { target: 34963 }) };
    offset += part.length;
    return view;
  });
  const gltf = {
    asset: { version: '2.0', generator: 'racket campus tools/assets/build.mjs', copyright: 'Kenney (kenney.nl), CC0-1.0' },
    extensionsUsed: ['KHR_mesh_quantization'],
    extensionsRequired: ['KHR_mesh_quantization'],
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, indices: 3 }] }],
    accessors: [
      { bufferView: 0, componentType: 5126, count, type: 'VEC3', min: [0, 1, 2].map((k) => Math.min(...column(k))), max: [0, 1, 2].map((k) => Math.max(...column(k))) },
      { bufferView: 1, componentType: 5120, normalized: true, count, type: 'VEC3' },
      { bufferView: 2, componentType: 5123, normalized: true, count, type: 'VEC4' },
      { bufferView: 3, componentType: 5123, count: indices.length, type: 'SCALAR' },
    ],
    bufferViews,
    buffers: [{ byteLength: offset }],
  };
  let json = Buffer.from(JSON.stringify(gltf));
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
  const chunk = (body, type) => {
    const head = Buffer.alloc(8);
    head.writeUInt32LE(body.length, 0);
    head.write(type, 4, 'latin1');
    return Buffer.concat([head, body]);
  };
  const body = Buffer.concat([chunk(json, 'JSON'), chunk(Buffer.concat(parts), 'BIN\0')]);
  const head = Buffer.alloc(12);
  head.write('glTF', 0, 'latin1');
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(body.length + 12, 8);
  writeFileSync(new URL(`${name}.glb`, OUT), Buffer.concat([head, body]));
  console.log(`${name}: ${indices.length / 3} triangles, ${Math.round((body.length + 12) / 1024)} KB`);
}

const FORMAT = join('Models', 'GLB format');
for (const [name, pack, file, factor] of CHOSEN) {
  writeModel(name, readModel(join(pack, FORMAT, `${file}.glb`), readPng(join(pack, FORMAT, 'Textures', 'colormap.png')), factor));
}
