// Observe only the test app's final Web Audio gain. Never request microphone access.
(() => {
  let ctx, meter, samples, peak = 0, starts = 0, last = '';
  const send = () => {
    const line = [ctx?.state || "none", starts, Math.round(peak * 10000), innerWidth,
      Math.max(0, document.documentElement.scrollWidth - innerWidth)].join(" ");
    if (line !== last) window.webkit.messageHandlers.qa.postMessage(line);
    last = line;
  };
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function(...args) {
    const value = connect.apply(this,args);
    if (args[0] === this.context.destination && !meter) {
      ctx = this.context;
      meter = ctx.createAnalyser();
      meter.fftSize = 8192;
      samples = new Float32Array(meter.fftSize);
      connect.call(this,meter);
    }
    return value;
  };
  const start = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function(...args) {
    const result = start.apply(this,args);
    starts++;
    return result;
  };
  document.addEventListener('visibilitychange', () => {
    peak = 0;
    send();
  });
  setInterval(() => {
    if (meter) {
      meter.getFloatTimeDomainData(samples);
      for (const s of samples) peak = Math.max(peak, Math.abs(s));
    }
    send();
  }, 50);
})();
