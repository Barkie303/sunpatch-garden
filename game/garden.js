// garden.js — the living garden: state, soil beds, the day and season
// cycle, weather, growth, tools, and the seed-and-harvest economy.

SG.COLS = 8;
SG.ROWS = 5;
SG.TILE = 100;
SG.GRID_X = 396;
SG.GRID_Y = 140;
SG.CAN_MAX = 10;
SG.FESTIVAL_GOAL = 250;

SG.newTile = function () {
  return { tilled: false, crop: null, progress: 0, moisture: 0, wateredToday: false, seed: Math.random() };
};

SG.newState = function () {
  var tiles = [];
  for (var y = 0; y < SG.ROWS; y++) {
    var row = [];
    for (var x = 0; x < SG.COLS; x++) row.push(SG.newTile());
    tiles.push(row);
  }
  return {
    tiles: tiles,
    coins: 30,
    earned: 0,
    can: SG.CAN_MAX,
    seeds: { sunberry: 3, lettuce: 3, pepper: 0, melon: 0 },
    harvest: { sunberry: 0, lettuce: 0, pepper: 0, melon: 0 },
    tool: "hoe",           // hoe | can | basket | plant
    seedChoice: "sunberry",
    season: 0,             // 0 Spring .. 3 Winter
    day: 1,                // 1..7 within the season
    year: 1,
    dayClock: 0,           // 0..1 through the day
    weather: "sun",        // sun | rain | snow
    forecast: "sun",
    gardener: { x: 700, y: 560, tx: 700, ty: 560, face: 1, moving: false, action: null, actionT: 0, walkPhase: 0 },
    hover: null,           // {x, y} tile under the mouse
    pending: null,         // tile the gardener is walking to use a tool on
    particles: [],
    floaters: [],
    butterflies: [],
    message: "",
    messageT: 0,
    festivalDone: false,
    demo: 0,
    time: 0,
    nightFade: 0,
    shopPulse: 0
  };
};

SG.tileAt = function (state, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= SG.COLS || ty >= SG.ROWS) return null;
  return state.tiles[ty][tx];
};

SG.tileCenter = function (tx, ty) {
  return { x: SG.GRID_X + tx * SG.TILE + SG.TILE / 2, y: SG.GRID_Y + ty * SG.TILE + SG.TILE / 2 };
};

SG.tileFromPoint = function (px, py) {
  var tx = Math.floor((px - SG.GRID_X) / SG.TILE);
  var ty = Math.floor((py - SG.GRID_Y) / SG.TILE);
  if (tx < 0 || ty < 0 || tx >= SG.COLS || ty >= SG.ROWS) return null;
  return { x: tx, y: ty };
};

// The tile the gardener would act on: the hovered one, else the one faced.
SG.focusTile = function (state) {
  if (state.pending) return state.pending;
  if (state.hover) return state.hover;
  var g = state.gardener;
  var t = SG.tileFromPoint(g.x + g.face * 30, g.y + 18);
  return t;
};

SG.say = function (state, text) {
  state.message = text;
  state.messageT = 4.2;
};

SG.addFloater = function (state, x, y, text, color) {
  state.floaters.push({ x: x, y: y, text: text, color: color || "#fff6c8", t: 0, life: 1.6 });
};

SG.burst = function (state, x, y, kind, count) {
  for (var i = 0; i < count; i++) {
    var a = Math.random() * Math.PI * 2;
    var sp = 20 + Math.random() * 70;
    state.particles.push({
      kind: kind, x: x, y: y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      t: 0, life: 0.6 + Math.random() * 0.7, size: 2 + Math.random() * 3
    });
  }
};

// ---- weather and the calendar -------------------------------------------

SG.rollWeather = function (season) {
  var rainChance = [0.35, 0.2, 0.32, 0.45][season];
  if (Math.random() < rainChance) return season === 3 ? "snow" : "rain";
  return "sun";
};

SG.weatherLabel = function (w) {
  return w === "rain" ? "Rain" : w === "snow" ? "Snow" : "Sunny";
};

// Ends the day: crops drink what moisture is left, soil dries, the
// calendar turns, and tomorrow's weather arrives.
SG.endDay = function (state) {
  var dryRate = [0.55, 0.75, 0.5, 0.3][state.season];
  for (var y = 0; y < SG.ROWS; y++) {
    for (var x = 0; x < SG.COLS; x++) {
      var t = state.tiles[y][x];
      t.moisture = Math.max(0, t.moisture - dryRate);
      t.wateredToday = false;
    }
  }
  state.day++;
  if (state.day > SG.DAYS_PER_SEASON) {
    state.day = 1;
    state.season++;
    if (state.season > 3) { state.season = 0; state.year++; }
    SG.say(state, SG.seasonName(state.season) + " has arrived in Sunpatch Garden.");
  }
  state.weather = state.forecast;
  state.forecast = SG.rollWeather(state.season);
  if (state.weather === "rain") {
    for (var ry = 0; ry < SG.ROWS; ry++)
      for (var rx = 0; rx < SG.COLS; rx++)
        state.tiles[ry][rx].moisture = 1;
  }
  state.dayClock = 0;
  state.nightFade = 1;
};

// Growth ticks continuously so a watered crop visibly swells during the day.
SG.growCrops = function (state, dt) {
  var dayFraction = dt / SG.DAY_SECONDS;
  var moistureDrain = dayFraction * [0.8, 1.05, 0.7, 0.4][state.season];
  for (var y = 0; y < SG.ROWS; y++) {
    for (var x = 0; x < SG.COLS; x++) {
      var t = state.tiles[y][x];
      if (state.weather === "rain") t.moisture = Math.min(1, t.moisture + dt * 0.05);
      else t.moisture = Math.max(0, t.moisture - moistureDrain);
      if (!t.crop || t.progress >= 1) continue;
      var crop = SG.cropById(t.crop);
      var waterFactor = t.moisture > 0.3 ? 1 : 0.22;
      var seasonFactor = crop.seasonLove[state.season];
      if (state.weather === "snow") seasonFactor *= 0.15;
      var before = SG.stageOf(t.progress);
      t.progress = Math.min(1, t.progress + dayFraction * seasonFactor * waterFactor / crop.daysToRipe);
      var after = SG.stageOf(t.progress);
      if (after > before) {
        var c = SG.tileCenter(x, y);
        SG.burst(state, c.x, c.y - 14, "sparkle", after === 4 ? 12 : 5);
        if (after === 4) SG.addFloater(state, c.x, c.y - 44, crop.name + " ripe!", "#ffe98a");
      }
    }
  }
};

// ---- tools ---------------------------------------------------------------

SG.canUseOn = function (state, tile) {
  if (!tile) return false;
  if (state.tool === "hoe") return !tile.crop;
  if (state.tool === "plant") return tile.tilled && !tile.crop && state.seeds[state.seedChoice] > 0;
  if (state.tool === "can") return tile.tilled && state.can > 0 && tile.moisture < 0.98;
  if (state.tool === "basket") return !!tile.crop && tile.progress >= 1;
  return false;
};

// Applies the current tool to a tile. Returns true when something happened.
SG.useTool = function (state, tx, ty) {
  var tile = SG.tileAt(state, tx, ty);
  if (!tile) return false;
  var c = SG.tileCenter(tx, ty);
  var g = state.gardener;
  g.action = state.tool;
  g.actionT = 0.55;
  g.face = c.x >= g.x ? 1 : -1;

  if (state.tool === "hoe") {
    if (tile.crop) { SG.say(state, "That bed is growing. Harvest it first."); return false; }
    tile.tilled = !tile.tilled;
    if (!tile.tilled) tile.moisture = 0;
    SG.burst(state, c.x, c.y, "soil", 8);
    SG.audio.dig();
    return true;
  }
  if (state.tool === "plant") {
    var crop = SG.cropById(state.seedChoice);
    if (!tile.tilled) { SG.say(state, "Hoe the soil first, then plant."); return false; }
    if (tile.crop) { SG.say(state, "Something already grows there."); return false; }
    if (state.seeds[crop.id] <= 0) { SG.say(state, "No " + crop.name + " seeds left — buy more in the shop."); return false; }
    state.seeds[crop.id]--;
    tile.crop = crop.id;
    tile.progress = 0.01;
    SG.burst(state, c.x, c.y, "sparkle", 6);
    SG.audio.plant();
    SG.say(state, crop.name + " planted. Water it daily; ripe in about " + crop.daysToRipe + " days.");
    return true;
  }
  if (state.tool === "can") {
    if (!tile.tilled) { SG.say(state, "Water works on tilled beds."); return false; }
    if (state.can <= 0) { SG.say(state, "The can is empty — refill it at the well."); return false; }
    state.can--;
    tile.moisture = 1;
    tile.wateredToday = true;
    SG.audio.water();
    return true;
  }
  if (state.tool === "basket") {
    if (!tile.crop) { SG.say(state, "Nothing to pick there yet."); return false; }
    if (tile.progress < 1) { SG.say(state, "Not ripe yet — " + SG.STAGE_NAMES[SG.stageOf(tile.progress)].toLowerCase() + " stage."); return false; }
    var ripe = SG.cropById(tile.crop);
    state.harvest[ripe.id]++;
    tile.crop = null;
    tile.progress = 0;
    SG.burst(state, c.x, c.y - 10, "sparkle", 14);
    SG.addFloater(state, c.x, c.y - 48, "+1 " + ripe.short, "#c8ffb0");
    SG.audio.harvest();
    SG.say(state, "Harvested a " + ripe.name + ". Sell it from the Harvest panel.");
    return true;
  }
  return false;
};

SG.refillCan = function (state) {
  if (state.can >= SG.CAN_MAX) { SG.say(state, "The can is already full."); return false; }
  state.can = SG.CAN_MAX;
  SG.audio.refill();
  SG.say(state, "Can refilled at the well.");
  return true;
};

// ---- the shop ------------------------------------------------------------

SG.buySeed = function (state, cropId) {
  var crop = SG.cropById(cropId);
  if (state.coins < crop.seedPrice) {
    SG.say(state, "Not enough coins for " + crop.name + " seeds (" + crop.seedPrice + "c).");
    SG.audio.deny();
    return false;
  }
  state.coins -= crop.seedPrice;
  state.seeds[cropId]++;
  state.seedChoice = cropId;
  state.tool = "plant";
  state.shopPulse = 1;
  SG.audio.coin();
  SG.say(state, "Bought a packet of " + crop.name + " seeds. Click a tilled bed to plant.");
  return true;
};

SG.sellHarvest = function (state, cropId) {
  var crop = SG.cropById(cropId);
  var count = state.harvest[cropId];
  if (count <= 0) { SG.say(state, "No " + crop.name + " in the basket to sell."); return false; }
  var each = SG.saleValue(crop, state.season);
  var total = each * count;
  state.harvest[cropId] = 0;
  state.coins += total;
  state.earned += total;
  SG.audio.sell();
  SG.say(state, "Sold " + count + " " + crop.name + " for " + total + " coins" +
    (state.season === crop.bestSeason ? " (season bonus!)" : "") + ".");
  if (!state.festivalDone && state.earned >= SG.FESTIVAL_GOAL) {
    state.festivalDone = true;
    SG.say(state, "Bloom Festival ready! Sunpatch Garden earned " + state.earned + " coins. Keep growing!");
    SG.audio.festival();
  }
  return true;
};

// ---- gardener movement ---------------------------------------------------

SG.WELL = { x: 1152, y: 688 };

SG.moveGardener = function (state, dt) {
  var g = state.gardener;
  var dx = g.tx - g.x, dy = g.ty - g.y;
  var dist = Math.sqrt(dx * dx + dy * dy);
  var speed = 235;
  if (dist > 4) {
    var step = Math.min(dist, speed * dt);
    g.x += dx / dist * step;
    g.y += dy / dist * step;
    g.face = dx >= 0 ? 1 : -1;
    g.moving = true;
    g.walkPhase += dt * 11;
  } else {
    g.moving = false;
    if (state.pending) {
      var p = state.pending;
      state.pending = null;
      SG.useTool(state, p.x, p.y);
    }
  }
  if (g.actionT > 0) g.actionT -= dt;
  // Keep the gardener inside the garden grounds.
  g.x = Math.max(348, Math.min(1252, g.x));
  g.y = Math.max(96, Math.min(778, g.y));
};

// Sends the gardener to a tile and uses the current tool on arrival.
SG.walkToTileAndUse = function (state, tx, ty) {
  var c = SG.tileCenter(tx, ty);
  var g = state.gardener;
  g.tx = c.x;
  g.ty = c.y + 34;
  state.pending = { x: tx, y: ty };
};

SG.walkToWell = function (state) {
  var g = state.gardener;
  g.tx = SG.WELL.x - 46;
  g.ty = SG.WELL.y + 22;
  state.pending = null;
  SG.refillCan(state);
};

// ---- ambient life --------------------------------------------------------

SG.updateAmbient = function (state, dt) {
  var i, p;
  for (i = state.particles.length - 1; i >= 0; i--) {
    p = state.particles[i];
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === "drop") p.vy += 520 * dt;
    else if (p.kind === "sparkle") p.vy -= 26 * dt;
    else if (p.kind === "soil") p.vy += 300 * dt;
    else if (p.kind === "coin") p.vy += 160 * dt;
    if (p.t >= p.life) state.particles.splice(i, 1);
  }
  for (i = state.floaters.length - 1; i >= 0; i--) {
    var f = state.floaters[i];
    f.t += dt;
    f.y -= 26 * dt;
    if (f.t >= f.life) state.floaters.splice(i, 1);
  }
  for (i = 0; i < state.butterflies.length; i++) {
    var b = state.butterflies[i];
    b.t += dt;
    b.x = b.cx + Math.sin(b.t * 0.55 + b.phase) * 130 + Math.sin(b.t * 1.7 + b.phase) * 22;
    b.y = b.cy + Math.cos(b.t * 0.8 + b.phase) * 46 + Math.sin(b.t * 2.6) * 7;
  }
  if (state.weather === "rain" && Math.random() < 0.75) {
    state.particles.push({
      kind: "rain", x: 330 + Math.random() * 940, y: 70,
      vx: -60, vy: 620 + Math.random() * 180, t: 0, life: 1.3, size: 1
    });
  }
  if (state.season === 2 && Math.random() < 0.16) {
    state.particles.push({
      kind: "leaf", x: 340 + Math.random() * 920, y: 84,
      vx: -14 - Math.random() * 22, vy: 26 + Math.random() * 22,
      t: 0, life: 7, size: 4 + Math.random() * 3, spin: Math.random() * 6.28
    });
  }
  if (state.weather === "snow" && Math.random() < 0.4) {
    state.particles.push({
      kind: "snow", x: 330 + Math.random() * 940, y: 70,
      vx: -8 + Math.random() * 16, vy: 34 + Math.random() * 30,
      t: 0, life: 9, size: 2 + Math.random() * 2
    });
  }
  // The watering can pours while the watering action plays: droplets
  // leave the spout in an arc and land on the bed being watered.
  var g = state.gardener;
  if (g.action === "can" && g.actionT > 0) {
    var spoutX = g.x + g.face * 36, spoutY = g.y - 2;
    var aimX = spoutX + g.face * 60, aimY = spoutY + 40;
    var target = SG.focusTile(state);
    if (target) {
      var c = SG.tileCenter(target.x, target.y);
      aimX = c.x; aimY = c.y + 6;
    }
    for (var d = 0; d < 2; d++) {
      var flight = 0.42 + Math.random() * 0.14;
      state.particles.push({
        kind: "drop",
        x: spoutX + (Math.random() - 0.5) * 5, y: spoutY + (Math.random() - 0.5) * 4,
        vx: (aimX - spoutX) / flight + (Math.random() - 0.5) * 26,
        vy: (aimY - spoutY) / flight - 260 * flight + (Math.random() - 0.5) * 22,
        t: 0, life: flight + 0.06, size: 3
      });
    }
    // A soft splash where the water lands.
    if (Math.random() < 0.5) {
      state.particles.push({
        kind: "splash",
        x: aimX + (Math.random() - 0.5) * 44, y: aimY + (Math.random() - 0.5) * 16,
        vx: 0, vy: 0, t: 0, life: 0.3, size: 3 + Math.random() * 3
      });
    }
  }
  if (state.messageT > 0) state.messageT -= dt;
  if (state.nightFade > 0) state.nightFade = Math.max(0, state.nightFade - dt * 0.7);
  if (state.shopPulse > 0) state.shopPulse = Math.max(0, state.shopPulse - dt * 1.6);
};

// ---- demo gardens (for screenshots and a first look) ---------------------

function setTile(state, tx, ty, tilled, cropId, progress, moisture) {
  var t = SG.tileAt(state, tx, ty);
  if (!t) return;
  t.tilled = tilled;
  t.crop = cropId;
  t.progress = progress;
  t.moisture = moisture;
  t.wateredToday = moisture > 0.5;
}

function fillDemoGarden(state, plan) {
  for (var y = 0; y < SG.ROWS; y++) {
    for (var x = 0; x < SG.COLS; x++) {
      var cell = plan[y][x];
      if (cell === ".") continue;                       // plain grass
      if (cell === "t") { setTile(state, x, y, true, null, 0, 0.25); continue; }
      if (cell === "T") { setTile(state, x, y, true, null, 0, 0.9); continue; }
      var crop = cell[0] === "s" ? "sunberry" : cell[0] === "l" ? "lettuce" : cell[0] === "p" ? "pepper" : "melon";
      var stage = parseInt(cell[1], 10);
      var progress = [0.02, 0.18, 0.45, 0.78, 1][stage];
      setTile(state, x, y, true, crop, progress, stage === 4 ? 0.55 : 0.85);
    }
  }
}

SG.setupDemo = function (state, n) {
  state.demo = n;
  state.dayClock = 0.32;
  state.butterflies = [
    { cx: 640, cy: 300, x: 640, y: 300, t: 0.4, phase: 1.2, color: "#ffb3d9" },
    { cx: 950, cy: 470, x: 950, y: 470, t: 2.1, phase: 4.0, color: "#a8d8ff" },
    { cx: 520, cy: 520, x: 520, y: 520, t: 1.3, phase: 2.6, color: "#ffd98a" }
  ];

  if (n === 4) {
    // Autumn rain: Moonmelons ripe, peppers finishing, leaves falling.
    state.season = 2; state.day = 3; state.weather = "rain"; state.forecast = "sun";
    state.coins = 132; state.earned = 168; state.can = 6;
    state.seeds = { sunberry: 2, lettuce: 4, pepper: 1, melon: 3 };
    state.harvest = { sunberry: 1, lettuce: 3, pepper: 2, melon: 2 };
    fillDemoGarden(state, [
      ["m4", "m3", "m2", "t",  "l4", "l3", ".",  "."],
      ["m3", "m4", "p3", "p2", "l2", "T",  "t",  "."],
      ["p4", "p3", "m1", "m0", "l4", "l1", "T",  "."],
      ["t",  "p2", "m2", "m3", "l0", "T",  ".",  "."],
      [".",  "t",  "T",  "m4", "m1", ".",  ".",  "."]
    ]);
    state.tool = "basket";
    state.seedChoice = "melon";
    state.gardener.x = 560; state.gardener.y = 400;
    state.gardener.tx = 560; state.gardener.ty = 400;
    state.gardener.face = -1;
    state.gardener.action = "basket";
    state.gardener.actionT = 999;
    state.hover = { x: 1, y: 1 };
    SG.say(state, "Rain waters every bed today. Moonmelons are ripe for the basket!");
    return;
  }

  // Spring scenes 1-3 share one lush garden.
  state.season = 0; state.day = 4; state.weather = "sun"; state.forecast = "rain";
  state.coins = 86; state.earned = 104; state.can = 7;
  state.seeds = { sunberry: 4, lettuce: 5, pepper: 1, melon: 2 };
  state.harvest = { sunberry: 3, lettuce: 2, pepper: 0, melon: 0 };
  fillDemoGarden(state, [
    ["s4", "s3", "s2", "s1", "l4", "l3", "l2", "."],
    ["s3", "s4", "s0", "T",  "l2", "l4", "t",  "."],
    ["l3", "s2", "p1", "p2", "s3", "l1", "T",  "."],
    ["t",  "l0", "p0", "m1", "s1", "T",  ".",  "."],
    [".",  "t",  "T",  "m0", ".",  ".",  ".",  "."]
  ]);

  if (n === 2) {
    // Mid-watering: can tilted over a budding Sunberry, droplets falling.
    state.tool = "can";
    state.gardener.x = 700; state.gardener.y = 428;
    state.gardener.tx = 700; state.gardener.ty = 428;
    state.gardener.face = 1;
    state.gardener.action = "can";
    state.gardener.actionT = 999;
    state.hover = { x: 4, y: 2 };
    SG.say(state, "Watering the budding Sunberries — wet soil grows them twice as fast.");
  } else if (n === 3) {
    // Shop focus: a sale just landed, seed packets ready to buy.
    state.tool = "plant";
    state.seedChoice = "sunberry";
    state.gardener.x = 1050; state.gardener.y = 700;
    state.gardener.tx = 1050; state.gardener.ty = 700;
    state.gardener.face = 1;
    state.shopPulse = 1;
    state.hover = null;
    SG.addFloater(state, 170, 560, "Sold 3 Sunberries +33c", "#ffe98a");
    SG.burst(state, 170, 590, "coin", 16);
    SG.say(state, "Harvest sold! Buy Sunberry seeds for 4c — Spring is their season.");
  } else {
    // Cover scene: the whole thriving garden, can in hand.
    state.tool = "can";
    state.gardener.x = 820; state.gardener.y = 520;
    state.gardener.tx = 820; state.gardener.ty = 520;
    state.gardener.face = -1;
    state.gardener.action = "can";
    state.gardener.actionT = 999;
    state.hover = { x: 3, y: 3 };
    SG.say(state, "Spring, day 4. Sunberries ripen in the sun — water, harvest, sell, replant!");
  }
};

// A gentle first garden for real play: two sprouts already up.
SG.setupFreshGame = function (state) {
  state.butterflies = [
    { cx: 700, cy: 320, x: 700, y: 320, t: 0, phase: 0.5, color: "#ffb3d9" },
    { cx: 980, cy: 500, x: 980, y: 500, t: 1.7, phase: 3.1, color: "#a8d8ff" }
  ];
  setTile(state, 2, 1, true, "sunberry", 0.2, 0.8);
  setTile(state, 3, 1, true, "lettuce", 0.45, 0.8);
  setTile(state, 2, 2, true, null, 0, 0.3);
  setTile(state, 3, 2, true, null, 0, 0.3);
  setTile(state, 4, 2, true, null, 0, 0.3);
  state.forecast = SG.rollWeather(0);
  SG.say(state, "Welcome to Sunpatch Garden! Hoe a bed, plant seeds, and water every day.");
};
