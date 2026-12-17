import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const target = new URL('../apps/web/public/vendor/mediapipe/', import.meta.url);
await mkdir(target, {recursive:true});
const root = new URL('../node_modules/@mediapipe/tasks-vision/', import.meta.url);
for (const name of ['vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm']) {
  await copyFile(new URL(`wasm/${name}`, root), new URL(name, target));
}
for (const name of ['LICENSE', 'NOTICE']) await copyFile(new URL(name, root), new URL(name, target));
const model = await readFile(new URL('../apps/web/public/models/face_landmarker.task', import.meta.url));
if (createHash('sha256').update(model).digest('hex') !== '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff') throw new Error('Face model checksum mismatch');
console.log('Prepared local MediaPipe runtime; model checksum verified.');
