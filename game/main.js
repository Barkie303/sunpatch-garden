// main.js — Sunpatch Garden's boot and heartbeat: sizes the canvas to
// the window, reads the demo-scene switch, and runs the day loop.

(function () {
  var canvas = document.getElementById("game");
  var ctx = canvas.getContext("2d");

  function fitCanvas() {
    var scale = Math.min(window.innerWidth / SG.W, window.innerHeight / SG.H);
    canvas.style.width = Math.floor(SG.W * scale) + "px";
    canvas.style.height = Math.floor(SG.H * scale) + "px";
  }
  window.addEventListener("resize", fitCanvas);
  fitCanvas();

  var state = SG.newState();
  var demoMatch = /[?&]demo=([1-4])/.exec(window.location.search);
  if (demoMatch) {
    SG.setupDemo(state, parseInt(demoMatch[1], 10));
  } else {
    SG.setupFreshGame(state);
  }
  SG.attachInput(canvas, state);

  // In demo scenes the garden is posed for the camera: the day clock
  // rests, but water, sparkles, and coins keep moving so the scene
  // looks alive in any still frame.
  var demoSparkleT = 0;
  function demoTick(dt) {
    demoSparkleT += dt;
    if (demoSparkleT < 0.35) return;
    demoSparkleT = 0;
    if (state.demo === 4 && state.hover) {
      var c = SG.tileCenter(state.hover.x, state.hover.y);
      SG.burst(state, c.x, c.y - 16, "sparkle", 4);
    }
    if (state.demo === 3) {
      SG.burst(state, 252, 566, "coin", 3);
      if (state.floaters.length === 0) {
        SG.addFloater(state, 162, 618, "Sold 3 Sunberries +33c", "#ffe98a");
      }
    }
    if (state.demo === 1) {
      var ripe = SG.tileCenter(1, 1);
      SG.burst(state, ripe.x, ripe.y - 20, "sparkle", 2);
    }
  }

  var chirpT = 6;
  var last = performance.now();

  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    state.time += dt;

    SG.updateKeys(state, dt);
    SG.moveGardener(state, dt);
    SG.updateAmbient(state, dt);

    if (state.demo) {
      demoTick(dt);
    } else {
      SG.growCrops(state, dt);
      state.dayClock += dt / SG.DAY_SECONDS;
      if (state.dayClock >= 1) {
        SG.endDay(state);
        SG.audio.daybreak();
        SG.audio.setRain(state.weather === "rain");
      }
      chirpT -= dt;
      if (chirpT <= 0) {
        chirpT = 5 + Math.random() * 9;
        if (state.weather === "sun") SG.audio.chirp();
      }
    }

    SG.render(ctx, state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
