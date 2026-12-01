// audio.js — Sunpatch Garden's sounds, all synthesized with WebAudio:
// soft plucks for planting, splashes for watering, chimes for coins.

SG.audio = (function () {
  var ctx = null;
  var master = null;
  var rainGain = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume();
      return true;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return true;
  }

  // A gentle sine pluck with a quick decay, like a thumb piano.
  function pluck(freq, delay, length, gain) {
    if (!ensure()) return;
    var t0 = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t0);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.985, t0 + length);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain || 0.22, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + length);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + length + 0.05);
  }

  // Filtered noise for soil and water.
  function noiseBurst(delay, length, freq, gain, type) {
    if (!ensure()) return;
    var t0 = ctx.currentTime + (delay || 0);
    var len = Math.max(1, Math.floor(ctx.sampleRate * length));
    var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource();
    src.buffer = buffer;
    var filter = ctx.createBiquadFilter();
    filter.type = type || "lowpass";
    filter.frequency.value = freq;
    var g = ctx.createGain();
    g.gain.setValueAtTime(gain || 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + length);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
  }

  function setRain(on) {
    if (!ensure()) return;
    if (on && !rainGain) {
      var len = ctx.sampleRate * 2;
      var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      var src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      var filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 900;
      rainGain = ctx.createGain();
      rainGain.gain.value = 0;
      rainGain.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 1.2);
      src.connect(filter);
      filter.connect(rainGain);
      rainGain.connect(master);
      src.start();
      rainGain._src = src;
    } else if (!on && rainGain) {
      var g = rainGain;
      rainGain = null;
      g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.8);
      setTimeout(function () { try { g._src.stop(); } catch (e) { /* already stopped */ } }, 900);
    }
  }

  return {
    unlock: function () { ensure(); },
    setRain: setRain,
    dig: function () { noiseBurst(0, 0.16, 420, 0.3); pluck(140, 0.02, 0.12, 0.08); },
    plant: function () { pluck(523.25, 0, 0.22, 0.2); pluck(659.25, 0.07, 0.26, 0.16); },
    water: function () { noiseBurst(0, 0.5, 1600, 0.16, "bandpass"); noiseBurst(0.08, 0.4, 2400, 0.08, "bandpass"); },
    refill: function () { noiseBurst(0, 0.35, 1100, 0.14, "bandpass"); pluck(392, 0.2, 0.2, 0.12); },
    harvest: function () { pluck(659.25, 0, 0.18, 0.2); pluck(783.99, 0.06, 0.22, 0.2); pluck(1046.5, 0.12, 0.3, 0.16); },
    coin: function () { pluck(987.77, 0, 0.12, 0.16); pluck(1318.5, 0.05, 0.2, 0.14); },
    sell: function () { pluck(783.99, 0, 0.14, 0.18); pluck(987.77, 0.07, 0.14, 0.18); pluck(1174.66, 0.14, 0.24, 0.18); },
    deny: function () { pluck(196, 0, 0.18, 0.14); },
    daybreak: function () { pluck(523.25, 0, 0.3, 0.12); pluck(659.25, 0.12, 0.3, 0.12); pluck(783.99, 0.24, 0.4, 0.12); },
    festival: function () {
      var notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5];
      for (var i = 0; i < notes.length; i++) pluck(notes[i], i * 0.11, 0.34, 0.16);
    },
    chirp: function () {
      var base = 2100 + Math.random() * 700;
      pluck(base, 0, 0.07, 0.035);
      pluck(base * 1.18, 0.09, 0.06, 0.03);
      if (Math.random() < 0.5) pluck(base * 0.94, 0.19, 0.08, 0.028);
    }
  };
})();
