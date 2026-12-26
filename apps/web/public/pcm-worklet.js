/** Sends mono 30 ms frames to the page. Nothing is stored here or played back. */
class PcmTap extends AudioWorkletProcessor {
  constructor() {super(); this.size = Math.round(sampleRate * .03); this.frame = new Float32Array(this.size); this.used = 0; this.start = 0;}
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    for (let i = 0; i < channel.length; i++) {
      if (!this.used) this.start = currentTime + i / sampleRate;
      this.frame[this.used++] = channel[i];
      if (this.used === this.size) {
        this.port.postMessage({start:this.start, samples:this.frame}, [this.frame.buffer]);
        this.frame = new Float32Array(this.size); this.used = 0;
      }
    }
    return true;
  }
}
registerProcessor('pcm-tap', PcmTap);
