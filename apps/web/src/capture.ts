export interface CaptureChoices { camera: boolean; audio: boolean }
export interface CaptureTrack { stop(): void }
export interface CaptureStream { getTracks(): CaptureTrack[] }
/** Generation numbers prevent pending permission requests from reviving stopped devices. */
export class CaptureController<T extends CaptureStream> {
  private generation = 0;
  private stream: T | null = null;
  constructor(private acquire: (choices: CaptureChoices) => Promise<T>) {}
  stop() {
    this.generation += 1;
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = null;
  }
  async start(choices: CaptureChoices): Promise<T | null> {
    this.stop();
    if (!choices.camera && !choices.audio) throw new Error('Choose camera or microphone first.');
    const current = this.generation;
    const stream = await this.acquire({...choices});
    if (current !== this.generation) {
      stream.getTracks().forEach(track => track.stop());
      return null;
    }
    this.stream = stream;
    return stream;
  }
}
