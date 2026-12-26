import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const target = new URL('../apps/web/public/vendor/mediapipe/', import.meta.url);
await mkdir(target, {recursive:true});
const root = new URL('../node_modules/@mediapipe/tasks-vision/', import.meta.url);
for (const name of ['vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm']) {
  await copyFile(new URL(`wasm/${name}`, root), new URL(name, target));
}
for (const name of ['LICENSE', 'NOTICE']) await copyFile(new URL(name, root), new URL(name, target));
const models = {
  'face_landmarker.task':'64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff',
  'pose_landmarker_lite.task':'59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a',
};
for (const [name, expected] of Object.entries(models)) {
  const model = await readFile(new URL(`../apps/web/public/models/${name}`, import.meta.url));
  if (createHash('sha256').update(model).digest('hex') !== expected) throw new Error(`${name} checksum mismatch`);
}
// Speech runtime: copied locally because the library otherwise fetches it from a CDN.
const speech = new URL('../apps/web/public/vendor/onnxruntime/', import.meta.url);
await mkdir(speech, {recursive:true});
for (const name of ['ort-wasm-simd-threaded.asyncify.mjs', 'ort-wasm-simd-threaded.asyncify.wasm']) {
  await copyFile(new URL(`../node_modules/onnxruntime-web/dist/${name}`, import.meta.url), new URL(name, speech));
}
console.log('Prepared local vision and speech runtimes; vision model checksums verified.');
