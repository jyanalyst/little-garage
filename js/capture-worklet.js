// Runs on the audio thread: forwards each mic block (mono Float32) to the page. Nothing is stored here.
class CaptureProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch && ch.length) this.port.postMessage(ch.slice(0));
    return true;
  }
}
registerProcessor('vq-capture', CaptureProcessor);
