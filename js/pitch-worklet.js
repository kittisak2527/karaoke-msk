import { PitchShifter } from './pitch.js';

registerProcessor('pitch', class extends AudioWorkletProcessor {
  constructor() { super(); this.s = new PitchShifter(sampleRate); this.port.onmessage = e => this.s.set(e.data); }
  process([input], [out]) {
    const zero = this.zero ||= new Float32Array(out[0].length), l = input[0] || zero;
    this.s.process(l, input[1] || l, out[0], out[1]);
    return true;
  }
});
