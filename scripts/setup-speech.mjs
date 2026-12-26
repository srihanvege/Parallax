/** Optional one-time download (about 42 MB). Transcription then runs entirely on this computer. */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const revision = 'aeaa13760958b03fac5062f457d317d3319c3168';
const files = {
  'config.json':'251ea843b5901a99efa58c0b99b8052c6019aa3e7d2baf46693a1128ff606233',
  'generation_config.json':'7b2e8451ed5f118e75fdd991409d72119d21d2fef1eba9723f68fb9c57fe5dc9',
  'preprocessor_config.json':'a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d',
  'tokenizer.json':'5eb60cec1e77aeeb6869a2bb5a8e01a84c3fe5d072d75369343021fe6f5310d0',
  'tokenizer_config.json':'93879c3dccdd4b976f709acd85b44778873f30c275e67026f30ca1e4c975230c',
  'onnx/encoder_model_quantized.onnx':'697eaa5668bb13343965f423d6002273479b8508f592bd26970735516ed5039e',
  'onnx/decoder_model_merged_quantized.onnx':'f2df67fbe1cf39c9b050d05029b55e217a9467f3453ae5110e2bcc0f5ba73652',
};
const target = new URL('../apps/web/public/models/whisper-tiny.en/', import.meta.url);
const hash = data => createHash('sha256').update(data).digest('hex');
await mkdir(new URL('onnx/', target), {recursive:true});
for (const [name, expected] of Object.entries(files)) {
  const file = new URL(name, target);
  const existing = await readFile(file).catch(() => null);
  if (existing && hash(existing) === expected) continue;
  console.log(`Downloading ${name}…`);
  const response = await fetch(`https://huggingface.co/onnx-community/whisper-tiny.en_timestamped/resolve/${revision}/${name}`);
  if (!response.ok) throw new Error(`Download failed for ${name}: ${response.status}`);
  const data = Buffer.from(await response.arrayBuffer());
  if (hash(data) !== expected) throw new Error(`Checksum mismatch for ${name}`);
  const partial = new URL(`${name}.partial`, target);
  await writeFile(partial, data); await rename(partial, file);
}
console.log('Local transcription model ready.');
