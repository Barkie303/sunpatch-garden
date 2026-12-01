// input.js — keyboard and mouse for Sunpatch Garden: walk with WASD or
// arrows, pick tools and seeds with number keys, work beds with Space
// or a click, and shop from the side panel.

SG.keysDown = {};

function canvasPoint(canvas, event) {
  var rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * SG.W / rect.width,
    y: (event.clientY - rect.top) * SG.H / rect.height
  };
}

function insideRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

// Uses the current tool on a tile: at once when the gardener is close,
// otherwise she walks over first.
SG.actOnTile = function (state, tx, ty) {
  var c = SG.tileCenter(tx, ty);
  var g = state.gardener;
  var dx = c.x - g.x, dy = c.y + 30 - g.y;
  if (dx * dx + dy * dy < 95 * 95) {
    state.pending = null;
    SG.useTool(state, tx, ty);
  } else {
    SG.walkToTileAndUse(state, tx, ty);
  }
};

SG.selectTool = function (state, tool) {
  state.tool = tool;
  state.pending = null;
  var names = { hoe: "Hoe — click grass to dig a bed.", can: "Watering can — click a bed to water it. Refill at the well.", basket: "Basket — click a ripe crop to harvest it." };
  if (names[tool]) SG.say(state, names[tool]);
};

SG.selectSeed = function (state, cropId) {
  var crop = SG.cropById(cropId);
  state.seedChoice = cropId;
  state.tool = "plant";
  state.pending = null;
  SG.say(state, crop.name + " seeds ×" + state.seeds[cropId] + ". " + crop.blurb + " Click a tilled bed to plant.");
};

SG.sleep = function (state) {
  SG.endDay(state);
  SG.audio.daybreak();
  SG.audio.setRain(state.weather === "rain");
  if (state.weather === "rain") SG.say(state, "A rainy " + SG.seasonName(state.season) + " day — every bed is watered for you.");
};

SG.attachInput = function (canvas, state) {
  canvas.addEventListener("mousemove", function (event) {
    var p = canvasPoint(canvas, event);
    state.hover = SG.tileFromPoint(p.x, p.y);
  });
  canvas.addEventListener("mouseleave", function () { state.hover = null; });

  canvas.addEventListener("mousedown", function (event) {
    SG.audio.unlock();
    var p = canvasPoint(canvas, event);
    var L = SG.computeLayout();
    var i;
    for (i = 0; i < L.tools.length; i++) {
      if (insideRect(p.x, p.y, L.tools[i])) { SG.selectTool(state, L.tools[i].tool); return; }
    }
    for (i = 0; i < L.seeds.length; i++) {
      if (insideRect(p.x, p.y, L.seeds[i].buy)) { SG.buySeed(state, L.seeds[i].cropId); return; }
      if (insideRect(p.x, p.y, L.seeds[i])) { SG.selectSeed(state, L.seeds[i].cropId); return; }
    }
    for (i = 0; i < L.harvest.length; i++) {
      if (insideRect(p.x, p.y, L.harvest[i].sell)) {
        if (SG.sellHarvest(state, L.harvest[i].cropId)) {
          SG.burst(state, L.harvest[i].sell.x + 30, L.harvest[i].sell.y + 14, "coin", 12);
        }
        return;
      }
    }
    if (insideRect(p.x, p.y, L.sleep)) { SG.sleep(state); return; }
    var wellDx = p.x - L.well.x, wellDy = p.y - L.well.y;
    if (wellDx * wellDx + wellDy * wellDy < L.well.r * L.well.r) {
      SG.walkToWell(state);
      return;
    }
    var tile = SG.tileFromPoint(p.x, p.y);
    if (tile) {
      SG.actOnTile(state, tile.x, tile.y);
      return;
    }
    if (p.x > 316) {
      // A click on open ground just walks there.
      state.gardener.tx = p.x;
      state.gardener.ty = p.y;
      state.pending = null;
    }
  });

  window.addEventListener("keydown", function (event) {
    var k = event.key.toLowerCase();
    SG.keysDown[k] = true;
    if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].indexOf(k) >= 0) event.preventDefault();
    SG.audio.unlock();
    if (k === "1") SG.selectTool(state, "hoe");
    else if (k === "2") SG.selectTool(state, "can");
    else if (k === "3") SG.selectTool(state, "basket");
    else if (k === "4") SG.selectSeed(state, "sunberry");
    else if (k === "5") SG.selectSeed(state, "lettuce");
    else if (k === "6") SG.selectSeed(state, "pepper");
    else if (k === "7") SG.selectSeed(state, "melon");
    else if (k === " " || k === "e") {
      var f = SG.focusTile(state);
      if (f) SG.actOnTile(state, f.x, f.y);
    } else if (k === "enter" || k === "n") {
      SG.sleep(state);
    } else if (k === "q") {
      var idx = SG.CROPS.findIndex(function (c) { return c.id === state.seedChoice; });
      SG.selectSeed(state, SG.CROPS[(idx + 1) % SG.CROPS.length].id);
    }
  });
  window.addEventListener("keyup", function (event) {
    SG.keysDown[event.key.toLowerCase()] = false;
  });
};

// Held movement keys steer the gardener directly.
SG.updateKeys = function (state, dt) {
  var dx = 0, dy = 0;
  if (SG.keysDown["a"] || SG.keysDown["arrowleft"]) dx -= 1;
  if (SG.keysDown["d"] || SG.keysDown["arrowright"]) dx += 1;
  if (SG.keysDown["w"] || SG.keysDown["arrowup"]) dy -= 1;
  if (SG.keysDown["s"] || SG.keysDown["arrowdown"]) dy += 1;
  if (dx === 0 && dy === 0) return;
  var g = state.gardener;
  var len = Math.sqrt(dx * dx + dy * dy);
  g.tx = g.x + dx / len * 70;
  g.ty = g.y + dy / len * 70;
  state.pending = null;
};
