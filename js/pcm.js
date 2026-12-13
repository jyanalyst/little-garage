/* PCM helpers: float <-> 16-bit, base64, streaming resample, 100 ms chunking. Works in browser and Node (tests). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VQPcm = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const RATE = 24000; // audio/pcm at 24 kHz, both directions

  function floatToInt16(f32) {
    const out = new Int16Array(f32.length);
    for (let i = 0; i < f32.length; i++) {
      const s = Math.max(-1, Math.min(1, f32[i]));
      out[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
    }
    return out;
  }

  function int16ToFloat(i16) {
    const out = new Float32Array(i16.length);
    for (let i = 0; i < i16.length; i++) out[i] = i16[i] / (i16[i] < 0 ? 0x8000 : 0x7fff);
    return out;
  }

  function int16ToBase64(i16) {
    const bytes = new Uint8Array(i16.buffer, i16.byteOffset, i16.byteLength);
    if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }

  function base64ToInt16(b64) {
    let bytes;
    if (typeof Buffer !== 'undefined') bytes = new Uint8Array(Buffer.from(b64, 'base64'));
    else {
      const bin = atob(b64);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    }
    // Little-endian PCM16; an odd trailing byte (never expected) is dropped.
    const n = bytes.length >> 1;
    const out = new Int16Array(n);
    for (let i = 0; i < n; i++) {
      const v = bytes[2 * i] | (bytes[2 * i + 1] << 8);
      out[i] = v & 0x8000 ? v - 0x10000 : v;
    }
    return out;
  }

  // Streaming linear resampler (state carries across blocks so there are no clicks at block edges).
  class Resampler {
    constructor(fromRate, toRate) {
      this.ratio = fromRate / toRate;
      this.pos = 0;
      this.last = 0;
    }
    process(inp) {
      if (this.ratio === 1) return inp;
      const out = [];
      let pos = this.pos;
      while (Math.floor(pos) + 1 <= inp.length - 1) {
        const i = Math.floor(pos);
        const frac = pos - i;
        const a = i < 0 ? this.last : inp[i];
        out.push(a * (1 - frac) + inp[i + 1] * frac);
        pos += this.ratio;
      }
      this.pos = pos - inp.length;
      if (inp.length) this.last = inp[inp.length - 1];
      return Float32Array.from(out);
    }
  }

  // Collects samples and hands back fixed-size chunks (default 100 ms at 24 kHz).
  class Chunker {
    constructor(size = RATE / 10) {
      this.size = size;
      this.buf = new Int16Array(0);
    }
    push(i16) {
      const merged = new Int16Array(this.buf.length + i16.length);
      merged.set(this.buf);
      merged.set(i16, this.buf.length);
      const chunks = [];
      let off = 0;
      while (merged.length - off >= this.size) {
        chunks.push(merged.slice(off, off + this.size));
        off += this.size;
      }
      this.buf = merged.slice(off);
      return chunks;
    }
    flush() {
      const rest = this.buf;
      this.buf = new Int16Array(0);
      return rest;
    }
  }

  return { RATE, floatToInt16, int16ToFloat, int16ToBase64, base64ToInt16, Resampler, Chunker };
});
