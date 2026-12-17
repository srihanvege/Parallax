import { expect, it, vi } from 'vitest';
import { CaptureController, type CaptureStream } from './capture';
it('does not acquire devices without a choice', async () => {
  const acquire = vi.fn();
  await expect(new CaptureController(acquire).start({camera:false, audio:false})).rejects.toThrow();
  expect(acquire).not.toHaveBeenCalled();
});
it('passes audio-only choices and releases the device', async () => {
  const stop = vi.fn(), stream = {getTracks: () => [{stop}]};
  const acquire = vi.fn(async () => stream);
  const controller = new CaptureController(acquire);
  expect(await controller.start({camera:false, audio:true})).toBe(stream);
  expect(acquire).toHaveBeenCalledWith({camera:false, audio:true});
  controller.stop(); controller.stop(); expect(stop).toHaveBeenCalledTimes(1);
});
it('releases a stream that arrives after stop', async () => {
  let resolve!: (s: CaptureStream) => void;
  const stop = vi.fn();
  const controller = new CaptureController(() => new Promise<CaptureStream>(r => {resolve = r;}));
  const pending = controller.start({camera:true, audio:false});
  controller.stop(); resolve({getTracks: () => [{stop}]});
  expect(await pending).toBeNull(); expect(stop).toHaveBeenCalledOnce();
});
it('propagates permission denial without retaining a device', async () => {
  const controller = new CaptureController(async () => {throw new Error('Permission denied');});
  await expect(controller.start({camera:true, audio:false})).rejects.toThrow('Permission denied');
  controller.stop();
});
it('releases the previous stream before a new request', async () => {
  const stop = vi.fn();
  const controller = new CaptureController(async () => ({getTracks: () => [{stop}]}));
  await controller.start({camera:true,audio:false});
  await controller.start({camera:false,audio:true});
  expect(stop).toHaveBeenCalledTimes(1);
  controller.stop();
});
