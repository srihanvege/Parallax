import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const file = new URL('../tests/fixtures/face-test.png', import.meta.url);
const expected = '1f61cf0603cef77ffca4e24848ddf8290b5651d03b957e93b742c9ef963b5c11';
let data = await readFile(file).catch(() => null);
if (!data) {
  const response = await fetch('https://storage.googleapis.com/mediapipe-assets/business-person.png');
  if (!response.ok) throw new Error(`Sample image download failed: ${response.status}`);
  data = Buffer.from(await response.arrayBuffer());
}
if (createHash('sha256').update(data).digest('hex') !== expected) throw new Error('Sample image checksum mismatch');
await mkdir(new URL('../tests/fixtures/', import.meta.url), {recursive:true});
await writeFile(file,data);
console.log('Browser-only public sample fixture prepared; not included in application or Git.');
const speech = new URL('../tests/fixtures/speech-test.wav', import.meta.url);
const speechHash = 'aa81c2552465568567e670f3823117e633900d16bd6202346a72f3c8464c74c8';
let clip = await readFile(speech).catch(() => null);
if (!clip) {
  const response = await fetch('https://huggingface.co/datasets/Xenova/transformers.js-docs/resolve/542437c29cc5273cfd29e25c77696f2b349badd7/jfk.wav');
  if (!response.ok) throw new Error(`Speech sample download failed: ${response.status}`);
  clip = Buffer.from(await response.arrayBuffer());
}
if (createHash('sha256').update(clip).digest('hex') !== speechHash) throw new Error('Speech sample checksum mismatch');
await writeFile(speech, clip);
console.log('Public-domain speech sample prepared for tests only.');
