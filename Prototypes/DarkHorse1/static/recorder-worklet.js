class Recorder extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.buffer = new Float32Array(options.processorOptions.chunkSize);
    this.length = 0;
  }

  process(inputs) {
    const channel = inputs[0][0];
    if (channel) {
      for (const sample of channel) {
        this.buffer[this.length++] = sample;
        if (this.length === this.buffer.length) this.flush();
      }
    }
    return true;
  }

  flush() {
    const pcm = new Int16Array(this.buffer.length);
    let energy = 0;
    this.buffer.forEach((value, i) => {
      const sample = Math.max(-1, Math.min(1, value));
      energy += sample * sample;
      pcm[i] = sample * 0x7fff;
    });
    this.port.postMessage({ pcm: pcm.buffer, rms: Math.sqrt(energy / pcm.length) }, [pcm.buffer]);
    this.length = 0;
  }
}

registerProcessor("recorder", Recorder);
