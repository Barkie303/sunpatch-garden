// render.js — everything Sunpatch Garden draws: the seasonal garden,
// crops at every growth stage, the gardener and her tools, the calendar,
// the seed and harvest panels, weather, particles, and the day's light.

SG.W = 1280;
SG.H = 800;

SG.PALETTES = [
  { grassA: "#7ec850", grassB: "#71ba46", tuft: "#4c9a3f", tree: "#ffb7d5", treeDark: "#f28fc0", flower: ["#ff9ecb", "#ffffff", "#ffd94d"], tint: "rgba(255,244,200,0.05)" },
  { grassA: "#5da83e", grassB: "#53a036", tuft: "#3c7a2c", tree: "#2f7d32", treeDark: "#256628", flower: ["#ffd94d", "#ff8a5c", "#ffffff"], tint: "rgba(255,230,160,0.08)" },
  { grassA: "#aba04c", grassB: "#9d9444", tuft: "#7d7434", tree: "#e8833a", treeDark: "#c95f24", flower: ["#e8a13a", "#c95f24", "#f2d38a"], tint: "rgba(255,190,110,0.10)" },
  { grassA: "#e2ecf1", grassB: "#d4e3ea", tuft: "#bcd2de", tree: "#8a97a3", treeDark: "#6e7c88", flower: ["#ffffff", "#cfe4f2", "#ffffff"], tint: "rgba(200,225,255,0.10)" }
];

// Deterministic scatter so grass tufts and flowers never flicker.
function hash2(x, y) {
  var h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.font = (weight || "bold") + " " + size + "px 'Trebuchet MS', Verdana, sans-serif";
  ctx.textAlign = align || "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// ---- shared layout (input.js hit-tests against these rects) --------------

SG.computeLayout = function () {
  var L = { tools: [], seeds: [], harvest: [], sleep: null, well: { x: SG.WELL.x, y: SG.WELL.y, r: 52 } };
  var toolDefs = [
    { tool: "hoe", label: "Hoe", key: "1" },
    { tool: "can", label: "Watering Can", key: "2" },
    { tool: "basket", label: "Basket", key: "3" }
  ];
  for (var i = 0; i < 3; i++) {
    L.tools.push({ x: 24, y: 108 + i * 44, w: 276, h: 38, tool: toolDefs[i].tool, label: toolDefs[i].label, key: toolDefs[i].key });
  }
  for (var s = 0; s < SG.CROPS.length; s++) {
    var sy = 264 + s * 64;
    L.seeds.push({
      x: 24, y: sy, w: 276, h: 58, cropId: SG.CROPS[s].id,
      buy: { x: 222, y: sy + 14, w: 68, h: 30 }
    });
  }
  for (var hI = 0; hI < SG.CROPS.length; hI++) {
    var hy = 548 + hI * 45;
    L.harvest.push({
      x: 24, y: hy, w: 276, h: 40, cropId: SG.CROPS[hI].id,
      sell: { x: 214, y: hy + 6, w: 76, h: 28 }
    });
  }
  L.sleep = { x: 24, y: 730, w: 276, h: 30 };
  return L;
};

// ---- small icons ----------------------------------------------------------

function drawCoin(ctx, x, y, r) {
  ctx.fillStyle = "#f6c945";
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
  ctx.strokeStyle = "#c9962a"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#ffe89a";
  ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.32, 0, 6.283); ctx.fill();
}

function drawDroplet(ctx, x, y, s, color) {
  ctx.fillStyle = color || "#4db8e8";
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.bezierCurveTo(x + s * 0.8, y - s * 0.1, x + s * 0.62, y + s * 0.75, x, y + s * 0.75);
  ctx.bezierCurveTo(x - s * 0.62, y + s * 0.75, x - s * 0.8, y - s * 0.1, x, y - s);
  ctx.fill();
}

function drawSunIcon(ctx, x, y, r) {
  ctx.strokeStyle = "#f6a93b"; ctx.lineWidth = 3; ctx.lineCap = "round";
  for (var i = 0; i < 8; i++) {
    var a = i * Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r + 2), y + Math.sin(a) * (r + 2));
    ctx.lineTo(x + Math.cos(a) * (r + 7), y + Math.sin(a) * (r + 7));
    ctx.stroke();
  }
  ctx.fillStyle = "#ffd94d";
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
  ctx.strokeStyle = "#e8a93b"; ctx.lineWidth = 2; ctx.stroke();
}

function drawWeatherIcon(ctx, weather, x, y, s) {
  if (weather === "sun") { drawSunIcon(ctx, x, y, s * 0.55); return; }
  ctx.fillStyle = "#eef3f7";
  ctx.beginPath();
  ctx.arc(x - s * 0.35, y, s * 0.42, 0, 6.283);
  ctx.arc(x + s * 0.1, y - s * 0.28, s * 0.5, 0, 6.283);
  ctx.arc(x + s * 0.42, y + s * 0.05, s * 0.36, 0, 6.283);
  ctx.fill();
  ctx.strokeStyle = "#b9c9d4"; ctx.lineWidth = 2; ctx.stroke();
  if (weather === "rain") {
    ctx.strokeStyle = "#4db8e8"; ctx.lineWidth = 3; ctx.lineCap = "round";
    for (var i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * s * 0.4, y + s * 0.5);
      ctx.lineTo(x + i * s * 0.4 - 3, y + s * 0.85);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = "#ffffff";
    for (var j = -1; j <= 1; j++) {
      ctx.beginPath(); ctx.arc(x + j * s * 0.4, y + s * 0.62, 3, 0, 6.283); ctx.fill();
    }
  }
}

function drawStar(ctx, x, y, r, color) {
  ctx.fillStyle = color || "#ffd94d";
  ctx.beginPath();
  for (var i = 0; i < 10; i++) {
    var a = -Math.PI / 2 + i * Math.PI / 5;
    var rr = i % 2 === 0 ? r : r * 0.45;
    var px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
}

// ---- crops at every growth stage ------------------------------------------

function leaf(ctx, x, y, len, wid, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(len / 2, 0, len / 2, wid / 2, 0, 0, 6.283);
  ctx.fill();
  ctx.restore();
}

function drawFruit(ctx, crop, x, y, s) {
  if (crop.id === "sunberry") {
    var spots = [[-0.32, 0.1], [0.05, -0.28], [0.34, 0.14], [-0.08, 0.3], [0.2, -0.05]];
    for (var i = 0; i < spots.length; i++) {
      var fx = x + spots[i][0] * s, fy = y + spots[i][1] * s;
      ctx.fillStyle = crop.fruit;
      ctx.beginPath(); ctx.arc(fx, fy, s * 0.17, 0, 6.283); ctx.fill();
      ctx.fillStyle = "#ffc9a3";
      ctx.beginPath(); ctx.arc(fx - s * 0.05, fy - s * 0.06, s * 0.055, 0, 6.283); ctx.fill();
    }
  } else if (crop.id === "pepper") {
    var hangs = [[-0.3, 0.05], [0.02, 0.16], [0.3, 0.0]];
    for (var p = 0; p < hangs.length; p++) {
      var px = x + hangs[p][0] * s, py = y + hangs[p][1] * s;
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.ellipse(px, py + s * 0.14, s * 0.11, s * 0.24, 0.15, 0, 6.283);
      ctx.fill();
      ctx.fillStyle = crop.leafDark;
      ctx.fillRect(px - s * 0.07, py - s * 0.13, s * 0.14, s * 0.07);
      ctx.fillStyle = "#ffb3a3";
      ctx.beginPath(); ctx.ellipse(px - s * 0.04, py + s * 0.08, s * 0.03, s * 0.1, 0.15, 0, 6.283); ctx.fill();
    }
  } else if (crop.id === "melon") {
    ctx.fillStyle = crop.fruit;
    ctx.beginPath(); ctx.arc(x, y + s * 0.16, s * 0.34, 0, 6.283); ctx.fill();
    ctx.strokeStyle = crop.fruitDark; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y + s * 0.16, s * 0.34, 0.4, 2.4); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y + s * 0.16, s * 0.2, 0.9, 2.1); ctx.stroke();
    ctx.fillStyle = "#eaf4ff";
    ctx.beginPath(); ctx.arc(x - s * 0.14, y + s * 0.02, s * 0.07, 0, 6.283); ctx.fill();
    ctx.strokeStyle = crop.leafDark; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y - s * 0.16); ctx.quadraticCurveTo(x + s * 0.1, y - s * 0.3, x + s * 0.2, y - s * 0.26); ctx.stroke();
  } else { // lettuce: a full fluffy head
    for (var ring = 3; ring >= 1; ring--) {
      ctx.fillStyle = ring === 3 ? crop.leafDark : ring === 2 ? crop.leaf : crop.fruit;
      ctx.beginPath();
      var rr = s * 0.16 * ring;
      for (var a = 0; a <= 12; a++) {
        var ang = a / 12 * 6.283;
        var wob = rr * (1 + 0.16 * Math.sin(ang * 5 + ring));
        var lx = x + Math.cos(ang) * wob, ly = y + s * 0.12 + Math.sin(ang) * wob * 0.72;
        if (a === 0) ctx.moveTo(lx, ly); else ctx.lineTo(lx, ly);
      }
      ctx.closePath(); ctx.fill();
    }
  }
}

// Draws one crop centered at (x, y) with the given stage and wilt amount.
SG.drawCrop = function (ctx, crop, stage, x, y, size, wilt, time) {
  var s = size;
  var droop = wilt * 0.55;
  var leafCol = wilt > 0.5 ? crop.leafDark : crop.leaf;
  var bob = stage === 4 ? Math.sin(time * 2 + x * 0.05) * 1.6 : 0;
  y += bob;

  if (stage === 0) {
    ctx.fillStyle = "#e8d8a8";
    var dots = [[-0.2, 0.05], [0.02, -0.12], [0.22, 0.08], [-0.08, 0.2], [0.12, 0.22]];
    for (var d = 0; d < dots.length; d++) {
      ctx.beginPath();
      ctx.ellipse(x + dots[d][0] * s, y + dots[d][1] * s, s * 0.05, s * 0.035, 0.4, 0, 6.283);
      ctx.fill();
    }
    return;
  }

  // Stem.
  ctx.strokeStyle = crop.leafDark;
  ctx.lineWidth = Math.max(2, s * 0.05);
  ctx.lineCap = "round";
  var stemTop = y - s * (stage === 1 ? 0.22 : stage === 2 ? 0.34 : 0.42);
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.22);
  ctx.quadraticCurveTo(x + droop * s * 0.2, (y + stemTop) / 2, x + droop * s * 0.3, stemTop);
  ctx.stroke();
  var topX = x + droop * s * 0.3;

  // Leaves grow bushier with each stage.
  var leafCount = stage === 1 ? 2 : stage === 2 ? 5 : 7;
  var leafLen = s * (stage === 1 ? 0.3 : stage === 2 ? 0.42 : 0.5);
  for (var i = 0; i < leafCount; i++) {
    var ang = -Math.PI / 2 + (i - (leafCount - 1) / 2) * 0.62 + droop * 0.7;
    var ly = stemTop + (i % 3) * s * 0.07;
    leaf(ctx, topX, ly, leafLen * (0.8 + 0.1 * (i % 3)), leafLen * 0.42, ang, i % 2 ? crop.leafDark : leafCol);
  }
  if (crop.id === "lettuce" && stage >= 2) {
    // Lettuce reads as a rosette even before it is ripe.
    drawFruit(ctx, crop, x, y - s * 0.02, s * (stage === 2 ? 0.55 : 0.8));
    if (stage === 4) drawFruit(ctx, crop, x, y - s * 0.02, s);
    return;
  }
  if (stage === 3) {
    ctx.fillStyle = crop.blossom;
    var buds = [[-0.24, -0.3], [0.05, -0.42], [0.26, -0.26], [-0.05, -0.18]];
    for (var b = 0; b < buds.length; b++) {
      ctx.beginPath();
      ctx.arc(topX + buds[b][0] * s, stemTop + buds[b][1] * s * 0.4, s * 0.07, 0, 6.283);
      ctx.fill();
      ctx.fillStyle = "#ffd94d";
      ctx.beginPath();
      ctx.arc(topX + buds[b][0] * s, stemTop + buds[b][1] * s * 0.4, s * 0.028, 0, 6.283);
      ctx.fill();
      ctx.fillStyle = crop.blossom;
    }
    ctx.fillStyle = crop.fruitDark;
    ctx.beginPath(); ctx.arc(topX + s * 0.14, stemTop + s * 0.06, s * 0.05, 0, 6.283); ctx.fill();
  }
  if (stage === 4) {
    drawFruit(ctx, crop, topX, stemTop + s * 0.12, s);
    // A golden pulse and a bouncing marker say "pick me" at any size.
    var pulse = 0.5 + 0.5 * Math.sin(time * 3 + x * 0.03);
    ctx.strokeStyle = "rgba(255,217,77," + (0.35 + pulse * 0.4) + ")";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y + s * 0.24, s * 0.42, s * 0.13, 0, 0, 6.283);
    ctx.stroke();
    var my = stemTop - s * 0.34 + Math.sin(time * 3.4 + x * 0.05) * 3;
    ctx.fillStyle = "#ffd94d";
    ctx.beginPath(); ctx.arc(topX, my, s * 0.13, 0, 6.283); ctx.fill();
    ctx.strokeStyle = "#c9962a"; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, "!", topX, my + 1, Math.max(11, s * 0.2), "#7a4d12", "center");
  }
};

// ---- the garden ground -----------------------------------------------------

function drawGround(ctx, state) {
  var pal = SG.PALETTES[state.season];
  ctx.fillStyle = pal.grassA;
  ctx.fillRect(0, 0, SG.W, SG.H);
  // Mowing stripes across the garden grounds.
  ctx.fillStyle = pal.grassB;
  for (var i = 0; i < 12; i++) {
    if (i % 2 === 0) ctx.fillRect(316 + i * 84, 66, 84, SG.H - 66);
  }
  // Tufts, tiny flowers, fallen leaves, snow sparkle.
  for (var gy = 0; gy < 18; gy++) {
    for (var gx = 0; gx < 22; gx++) {
      var px = 330 + gx * 43 + hash2(gx, gy) * 26;
      var py = 84 + gy * 40 + hash2(gy, gx * 3) * 22;
      if (px > SG.GRID_X - 14 && px < SG.GRID_X + SG.COLS * SG.TILE + 14 && py > SG.GRID_Y - 14 && py < SG.GRID_Y + SG.ROWS * SG.TILE + 14) continue;
      var h = hash2(gx * 7, gy * 13);
      if (h < 0.42) {
        ctx.strokeStyle = pal.tuft;
        ctx.lineWidth = 2; ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(px, py); ctx.lineTo(px - 3, py - 7);
        ctx.moveTo(px + 3, py); ctx.lineTo(px + 5, py - 6);
        ctx.stroke();
      } else if (h < 0.52) {
        ctx.fillStyle = pal.flower[Math.floor(h * 20) % pal.flower.length];
        ctx.beginPath(); ctx.arc(px, py, 3.2, 0, 6.283); ctx.fill();
        ctx.fillStyle = "#ffd94d";
        ctx.beginPath(); ctx.arc(px, py, 1.3, 0, 6.283); ctx.fill();
      } else if (state.season === 2 && h < 0.66) {
        ctx.fillStyle = pal.flower[Math.floor(h * 30) % pal.flower.length];
        ctx.beginPath(); ctx.ellipse(px, py, 5, 3, h * 6, 0, 6.283); ctx.fill();
      }
    }
  }
  // Stone path along the bottom of the grounds.
  for (var s = 0; s < 9; s++) {
    var sx = 430 + s * 78 + (s % 2) * 12;
    ctx.fillStyle = "#cbbfa8";
    ctx.beginPath(); ctx.ellipse(sx, 692 + (s % 2) * 10, 26, 11, 0.1, 0, 6.283); ctx.fill();
    ctx.strokeStyle = "#a89880"; ctx.lineWidth = 2; ctx.stroke();
  }
}

function drawFence(ctx, state) {
  var x0 = SG.GRID_X - 16, y0 = SG.GRID_Y - 16;
  var x1 = SG.GRID_X + SG.COLS * SG.TILE + 16, y1 = SG.GRID_Y + SG.ROWS * SG.TILE + 16;
  ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 5;
  ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  ctx.fillStyle = "#a06a34";
  var i, px, py;
  for (i = 0; i <= 16; i++) {
    px = x0 + i * (x1 - x0) / 16;
    ctx.fillRect(px - 4, y0 - 9, 8, 18);
    ctx.fillRect(px - 4, y1 - 9, 8, 18);
  }
  for (i = 0; i <= 10; i++) {
    py = y0 + i * (y1 - y0) / 10;
    ctx.fillRect(x0 - 9, py - 4, 18, 8);
    ctx.fillRect(x1 - 9, py - 4, 18, 8);
  }
  if (state.season === 3) {
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillRect(x0, y0 - 3, x1 - x0, 5);
    ctx.fillRect(x0, y1 - 2, x1 - x0, 5);
  }
  if (state.season === 1) {
    // Sunflowers nodding along the top fence.
    for (i = 0; i < 5; i++) {
      px = x0 + 90 + i * 180;
      ctx.strokeStyle = "#2f7d32"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(px, y0 + 4); ctx.lineTo(px, y0 - 30); ctx.stroke();
      drawSunIcon(ctx, px, y0 - 38, 10);
      ctx.fillStyle = "#7a4d12";
      ctx.beginPath(); ctx.arc(px, y0 - 38, 5.5, 0, 6.283); ctx.fill();
    }
  }
}

function drawTree(ctx, state) {
  var pal = SG.PALETTES[state.season];
  var x = 1224, y = 128;
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.beginPath(); ctx.ellipse(x, y + 58, 46, 12, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = "#7a4d26";
  ctx.fillRect(x - 7, y + 6, 14, 52);
  ctx.strokeStyle = "#7a4d26"; ctx.lineWidth = 6; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x, y + 16); ctx.lineTo(x - 26, y - 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y + 12); ctx.lineTo(x + 28, y - 12); ctx.stroke();
  if (state.season === 3) {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.ellipse(x - 24, y - 12, 16, 6, 0, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 26, y - 16, 15, 6, 0, 0, 6.283); ctx.fill();
    return;
  }
  var puffs = [[0, -26, 34], [-30, -10, 24], [30, -12, 25], [-12, -40, 22], [14, -42, 21]];
  for (var i = 0; i < puffs.length; i++) {
    ctx.fillStyle = i % 2 ? pal.treeDark : pal.tree;
    ctx.beginPath(); ctx.arc(x + puffs[i][0], y + puffs[i][1], puffs[i][2], 0, 6.283); ctx.fill();
  }
  if (state.season === 0) {
    ctx.fillStyle = "#fff0f6";
    for (var j = 0; j < 8; j++) {
      ctx.beginPath();
      ctx.arc(x - 34 + hash2(j, 3) * 68, y - 52 + hash2(5, j) * 40, 3.4, 0, 6.283);
      ctx.fill();
    }
  }
  if (state.season === 2) {
    ctx.fillStyle = "#f2d38a";
    for (var k = 0; k < 6; k++) {
      ctx.beginPath();
      ctx.arc(x - 30 + hash2(k, 9) * 60, y - 48 + hash2(2, k) * 36, 3, 0, 6.283);
      ctx.fill();
    }
  }
}

function drawWell(ctx, state) {
  var x = SG.WELL.x, y = SG.WELL.y;
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.beginPath(); ctx.ellipse(x, y + 26, 48, 12, 0, 0, 6.283); ctx.fill();
  // Stone ring.
  ctx.fillStyle = "#9aa5ad";
  ctx.beginPath(); ctx.ellipse(x, y + 8, 40, 20, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = "#7d8891";
  ctx.beginPath(); ctx.ellipse(x, y + 3, 40, 19, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = "#2e5f7a";
  ctx.beginPath(); ctx.ellipse(x, y + 2, 30, 13, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = "#7fd4f2";
  ctx.beginPath(); ctx.ellipse(x - 8, y - 1, 12, 4, 0, 0, 6.283); ctx.fill();
  // Posts, roof, crank, bucket.
  ctx.fillStyle = "#7a4d26";
  ctx.fillRect(x - 34, y - 44, 8, 48);
  ctx.fillRect(x + 26, y - 44, 8, 48);
  ctx.fillStyle = "#b84a2e";
  ctx.beginPath();
  ctx.moveTo(x - 46, y - 42); ctx.lineTo(x, y - 64); ctx.lineTo(x + 46, y - 42);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#5b3a1e"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x - 30, y - 36); ctx.lineTo(x + 30, y - 36); ctx.stroke();
  ctx.strokeStyle = "#4a3220"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y - 36); ctx.lineTo(x, y - 14); ctx.stroke();
  ctx.fillStyle = "#8a5a2b";
  ctx.beginPath();
  ctx.moveTo(x - 9, y - 14); ctx.lineTo(x + 9, y - 14); ctx.lineTo(x + 6, y - 2); ctx.lineTo(x - 6, y - 2);
  ctx.closePath(); ctx.fill();
  // Sign.
  ctx.fillStyle = "#f7ead0";
  roundRect(ctx, x - 44, y + 30, 88, 20, 5); ctx.fill();
  ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, "WELL · refill", x, y + 41, 12, "#5b3a1e", "center");
}

// ---- beds ------------------------------------------------------------------

function drawBed(ctx, state, tx, ty) {
  var x = SG.GRID_X + tx * SG.TILE, y = SG.GRID_Y + ty * SG.TILE;
  var tile = state.tiles[ty][tx];
  var pal = SG.PALETTES[state.season];
  if (!tile.tilled) {
    ctx.fillStyle = (tx + ty) % 2 ? pal.grassB : pal.grassA;
    ctx.fillRect(x, y, SG.TILE, SG.TILE);
    ctx.strokeStyle = pal.tuft;
    ctx.lineWidth = 2; ctx.lineCap = "round";
    for (var gI = 0; gI < 3; gI++) {
      var gx = x + 18 + hash2(tx * 3 + gI, ty) * 64;
      var gy = y + 26 + hash2(ty * 5 + gI, tx) * 56;
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 9);
      ctx.moveTo(gx + 4, gy); ctx.lineTo(gx + 7, gy - 8);
      ctx.stroke();
    }
    if (hash2(tx * 11, ty * 7) < 0.3) {
      ctx.fillStyle = pal.flower[Math.floor(hash2(tx, ty) * 10) % pal.flower.length];
      ctx.beginPath(); ctx.arc(x + 30 + hash2(tx, ty * 3) * 40, y + 30 + hash2(ty, tx * 3) * 40, 4, 0, 6.283); ctx.fill();
    }
    return;
  }
  // Wooden bed frame.
  ctx.fillStyle = "#8a5a2b";
  roundRect(ctx, x + 3, y + 3, SG.TILE - 6, SG.TILE - 6, 8); ctx.fill();
  ctx.fillStyle = "#a06a34";
  roundRect(ctx, x + 6, y + 6, SG.TILE - 12, SG.TILE - 12, 6); ctx.fill();
  // Soil: wet is dark and rich, dry is pale and cracked.
  var wet = tile.moisture;
  var soil = wet > 0.55 ? "#5b3a22" : wet > 0.28 ? "#75502f" : "#96754a";
  ctx.fillStyle = soil;
  roundRect(ctx, x + 11, y + 11, SG.TILE - 22, SG.TILE - 22, 5); ctx.fill();
  // Furrows.
  ctx.strokeStyle = wet > 0.28 ? "rgba(0,0,0,0.22)" : "rgba(90,60,30,0.35)";
  ctx.lineWidth = 3;
  for (var f = 0; f < 3; f++) {
    var fy = y + 30 + f * 20;
    ctx.beginPath();
    ctx.moveTo(x + 16, fy);
    ctx.quadraticCurveTo(x + SG.TILE / 2, fy + 3, x + SG.TILE - 16, fy);
    ctx.stroke();
  }
  if (wet > 0.55) {
    ctx.fillStyle = "rgba(160,220,255,0.35)";
    for (var wI = 0; wI < 4; wI++) {
      ctx.beginPath();
      ctx.ellipse(x + 24 + hash2(tx + wI, ty * 2) * 54, y + 24 + hash2(ty + wI, tx * 2) * 54, 6, 2.4, 0, 0, 6.283);
      ctx.fill();
    }
  } else if (wet <= 0.28) {
    ctx.strokeStyle = "rgba(70,45,20,0.5)"; ctx.lineWidth = 1.6;
    for (var cI = 0; cI < 3; cI++) {
      var cx = x + 24 + hash2(tx * 4 + cI, ty) * 50;
      var cy = y + 26 + hash2(ty * 4 + cI, tx) * 48;
      ctx.beginPath();
      ctx.moveTo(cx, cy); ctx.lineTo(cx + 7, cy + 5); ctx.lineTo(cx + 3, cy + 11);
      ctx.stroke();
    }
  }
  if (state.season === 3) {
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    roundRect(ctx, x + 11, y + 11, SG.TILE - 22, 12, 5); ctx.fill();
  }
  // The crop itself.
  if (tile.crop) {
    var crop = SG.cropById(tile.crop);
    var stage = SG.stageOf(tile.progress);
    var wilt = tile.moisture < 0.25 && tile.progress < 1 ? 1 : 0;
    SG.drawCrop(ctx, crop, stage, x + SG.TILE / 2, y + SG.TILE / 2 + 8, 62, wilt, state.time);
    // Growth + moisture pips under the plant.
    var bw = 52, bx = x + SG.TILE / 2 - bw / 2, by = y + SG.TILE - 17;
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    roundRect(ctx, bx, by, bw, 6, 3); ctx.fill();
    ctx.fillStyle = tile.progress >= 1 ? "#ffd94d" : "#7ed957";
    roundRect(ctx, bx, by, bw * Math.min(1, tile.progress), 6, 3); ctx.fill();
    ctx.fillStyle = "#4db8e8";
    roundRect(ctx, bx, by + 7, bw * tile.moisture, 4, 2); ctx.fill();
  }
}

function drawFocus(ctx, state) {
  var f = SG.focusTile(state);
  if (!f) return;
  var x = SG.GRID_X + f.x * SG.TILE, y = SG.GRID_Y + f.y * SG.TILE;
  var tile = SG.tileAt(state, f.x, f.y);
  var ok = SG.canUseOn(state, tile);
  ctx.strokeStyle = ok ? "#ffffff" : "rgba(255,120,100,0.9)";
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  roundRect(ctx, x + 4, y + 4, SG.TILE - 8, SG.TILE - 8, 9);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = ok ? "rgba(255,255,255,0.12)" : "rgba(255,90,70,0.10)";
  roundRect(ctx, x + 4, y + 4, SG.TILE - 8, SG.TILE - 8, 9);
  ctx.fill();
}

// ---- the gardener ------------------------------------------------------------

function drawToolInHand(ctx, state, hx, hy, face) {
  var g = state.gardener;
  var act = g.actionT > 0;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.scale(face, 1);
  if (state.tool === "hoe") {
    ctx.rotate(act ? -0.5 + Math.sin(state.time * 22) * 0.12 : -0.25);
    ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(16, 16); ctx.stroke();
    ctx.fillStyle = "#9aa5ad";
    ctx.beginPath();
    ctx.moveTo(14, 12); ctx.lineTo(26, 16); ctx.lineTo(22, 24); ctx.lineTo(12, 19);
    ctx.closePath(); ctx.fill();
  } else if (state.tool === "can") {
    ctx.rotate(act ? 0.55 : 0.08);
    // Body.
    ctx.fillStyle = "#3f8fd2";
    roundRect(ctx, -4, -6, 24, 18, 4); ctx.fill();
    ctx.fillStyle = "#2f6fa8";
    roundRect(ctx, -4, -6, 24, 6, 3); ctx.fill();
    // Spout with a rose head.
    ctx.strokeStyle = "#3f8fd2"; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(18, 6); ctx.lineTo(30, 12); ctx.stroke();
    ctx.fillStyle = "#2f6fa8";
    ctx.beginPath(); ctx.ellipse(32, 13, 5, 3.4, 0.6, 0, 6.283); ctx.fill();
    // Handle.
    ctx.strokeStyle = "#2f6fa8"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(6, -8, 7, Math.PI, 0); ctx.stroke();
    drawDroplet(ctx, 8, 4, 4.5, "#bfe6ff");
  } else if (state.tool === "basket") {
    ctx.fillStyle = "#c99a54";
    ctx.beginPath();
    ctx.moveTo(-2, -2); ctx.lineTo(24, -2); ctx.lineTo(19, 14); ctx.lineTo(3, 14);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#a1763a"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(22, 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(1, 9); ctx.lineTo(21, 9); ctx.stroke();
    ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(11, -3, 10, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = "#ff7a3c";
    ctx.beginPath(); ctx.arc(8, -3, 4.5, 0, 6.283); ctx.fill();
    ctx.fillStyle = "#a8c8ec";
    ctx.beginPath(); ctx.arc(15, -4, 4, 0, 6.283); ctx.fill();
  } else { // plant: a seed packet
    ctx.rotate(-0.15);
    ctx.fillStyle = "#f7ead0";
    roundRect(ctx, 0, -10, 16, 20, 2); ctx.fill();
    ctx.strokeStyle = "#c9a86a"; ctx.lineWidth = 2; ctx.stroke();
    var crop = SG.cropById(state.seedChoice);
    ctx.fillStyle = crop.fruit;
    ctx.beginPath(); ctx.arc(8, -2, 4, 0, 6.283); ctx.fill();
    ctx.fillStyle = crop.leaf;
    ctx.beginPath(); ctx.ellipse(8, 5, 4.5, 2.4, 0, 0, 6.283); ctx.fill();
  }
  ctx.restore();
}

function drawGardener(ctx, state) {
  var g = state.gardener;
  var bob = g.moving ? Math.abs(Math.sin(g.walkPhase)) * 3 : Math.sin(state.time * 2) * 0.8;
  var x = g.x, y = g.y - bob;
  // Shadow.
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.beginPath(); ctx.ellipse(g.x, g.y + 26, 20, 6, 0, 0, 6.283); ctx.fill();
  // Legs and boots.
  var legSwing = g.moving ? Math.sin(g.walkPhase) * 5 : 0;
  ctx.fillStyle = "#4a6fa5";
  ctx.fillRect(x - 9 + legSwing * 0.4, y + 8, 7, 12);
  ctx.fillRect(x + 2 - legSwing * 0.4, y + 8, 7, 12);
  ctx.fillStyle = "#6b4423";
  ctx.fillRect(x - 10 + legSwing * 0.4, y + 19, 9, 5);
  ctx.fillRect(x + 1 - legSwing * 0.4, y + 19, 9, 5);
  // Overalls and shirt.
  ctx.fillStyle = "#5b83b8";
  roundRect(ctx, x - 11, y - 8, 22, 18, 4); ctx.fill();
  ctx.fillStyle = "#f2c14e";
  roundRect(ctx, x - 12, y - 20, 24, 14, 5); ctx.fill();
  ctx.fillStyle = "#5b83b8";
  ctx.fillRect(x - 8, y - 20, 4, 12);
  ctx.fillRect(x + 4, y - 20, 4, 12);
  // Arms: the front arm reaches to the tool.
  ctx.strokeStyle = "#f7c08a"; ctx.lineWidth = 6; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x - g.face * 11, y - 16); ctx.lineTo(x - g.face * 15, y - 4); ctx.stroke();
  var handX = x + g.face * 16, handY = y - 6 + (g.actionT > 0 ? Math.sin(state.time * 18) * 1.5 : 0);
  ctx.beginPath(); ctx.moveTo(x + g.face * 11, y - 16); ctx.lineTo(handX, handY); ctx.stroke();
  drawToolInHand(ctx, state, handX, handY, g.face);
  // Head and straw hat.
  ctx.fillStyle = "#f7c08a";
  ctx.beginPath(); ctx.arc(x, y - 28, 11, 0, 6.283); ctx.fill();
  ctx.fillStyle = "#3a2a1a";
  ctx.beginPath(); ctx.arc(x + g.face * 4, y - 29, 1.8, 0, 6.283); ctx.fill();
  ctx.strokeStyle = "#b85c38"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x + g.face * 3, y - 24, 4, 0.15, 2.6); ctx.stroke();
  ctx.fillStyle = "#f2d38a";
  ctx.beginPath(); ctx.ellipse(x, y - 36, 19, 5.5, 0, 0, 6.283); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x, y - 40, 10, 7, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = "#e8833a";
  ctx.fillRect(x - 10, y - 38, 20, 3.4);
}

// ---- particles, floaters, butterflies ---------------------------------------

function drawParticles(ctx, state) {
  for (var i = 0; i < state.particles.length; i++) {
    var p = state.particles[i];
    var fade = 1 - p.t / p.life;
    if (p.kind === "drop") {
      ctx.globalAlpha = Math.min(1, fade + 0.25);
      drawDroplet(ctx, p.x, p.y, p.size + 1.6, "#6fc7f2");
    } else if (p.kind === "splash") {
      ctx.globalAlpha = fade * 0.8;
      ctx.strokeStyle = "#a8dcff"; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size * (1.6 - fade), p.size * 0.42 * (1.6 - fade), 0, 0, 6.283);
      ctx.stroke();
    } else if (p.kind === "sparkle") {
      ctx.globalAlpha = fade;
      drawStar(ctx, p.x, p.y, p.size + 2.4, "#ffe98a");
    } else if (p.kind === "soil") {
      ctx.globalAlpha = fade;
      ctx.fillStyle = "#6b4423";
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 0.8, 0, 6.283); ctx.fill();
    } else if (p.kind === "coin") {
      continue; // coins render with the floaters, above the panels
    } else if (p.kind === "rain") {
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = "#bfe6ff"; ctx.lineWidth = 2; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 5, p.y + 15); ctx.stroke();
    } else if (p.kind === "leaf") {
      ctx.globalAlpha = Math.min(1, fade + 0.3);
      ctx.fillStyle = "#e8833a";
      ctx.beginPath();
      ctx.ellipse(p.x + Math.sin(p.t * 3 + (p.spin || 0)) * 9, p.y, p.size, p.size * 0.55, p.t * 2.2, 0, 6.283);
      ctx.fill();
    } else if (p.kind === "snow") {
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(p.x + Math.sin(p.t * 2) * 6, p.y, p.size, 0, 6.283); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// Coins and floating labels sit above every panel so a sale at the
// shop counter is never hidden behind the panel it happened in.
function drawCoinsAndFloaters(ctx, state) {
  for (var i = 0; i < state.particles.length; i++) {
    var p = state.particles[i];
    if (p.kind !== "coin") continue;
    ctx.globalAlpha = 1 - p.t / p.life;
    drawCoin(ctx, p.x, p.y, 5);
  }
  ctx.globalAlpha = 1;
  for (var f = 0; f < state.floaters.length; f++) {
    var fl = state.floaters[f];
    var a = fl.t < 0.15 ? fl.t / 0.15 : 1 - Math.max(0, (fl.t - fl.life + 0.4) / 0.4);
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.font = "bold 17px 'Trebuchet MS', Verdana, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = 4; ctx.strokeStyle = "rgba(46,32,14,0.85)";
    ctx.strokeText(fl.text, fl.x, fl.y);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, fl.x, fl.y);
  }
  ctx.globalAlpha = 1;
}

function drawButterflies(ctx, state) {
  if (state.season === 3 || state.weather === "rain") return;
  for (var i = 0; i < state.butterflies.length; i++) {
    var b = state.butterflies[i];
    var flap = Math.abs(Math.sin(state.time * 14 + b.phase)) * 0.7 + 0.3;
    ctx.fillStyle = b.color;
    ctx.beginPath(); ctx.ellipse(b.x - 8 * flap, b.y - 3, 9.5 * flap, 6, -0.5, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.ellipse(b.x + 8 * flap, b.y - 3, 9.5 * flap, 6, 0.5, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.ellipse(b.x - 6 * flap, b.y + 4, 6.5 * flap, 4.4, 0.4, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.ellipse(b.x + 6 * flap, b.y + 4, 6.5 * flap, 4.4, -0.4, 0, 6.283); ctx.fill();
    ctx.fillStyle = "#4a3220";
    ctx.beginPath(); ctx.ellipse(b.x, b.y, 2.4, 6.4, 0, 0, 6.283); ctx.fill();
  }
}

// ---- the top bar and the season calendar ------------------------------------

function drawTopBar(ctx, state) {
  ctx.fillStyle = "#5b3a1e";
  ctx.fillRect(0, 0, SG.W, 66);
  ctx.fillStyle = "#6e4725";
  ctx.fillRect(0, 62, SG.W, 4);
  drawSunIcon(ctx, 36, 32, 13);
  // A tiny sprout beside the sun.
  ctx.strokeStyle = "#7ed957"; ctx.lineWidth = 3; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(36, 44); ctx.lineTo(36, 36); ctx.stroke();
  text(ctx, "Sunpatch Garden", 58, 34, 27, "#f7ead0", "left");
  // Coins.
  drawCoin(ctx, 318, 32, 11);
  text(ctx, String(state.coins), 336, 27, 21, "#ffe89a", "left");
  text(ctx, "coins", 336, 47, 11, "#d8b98a", "left");
  // Water meter.
  drawDroplet(ctx, 432, 30, 10, "#4db8e8");
  text(ctx, "Water " + state.can + "/" + SG.CAN_MAX, 448, 20, 12, "#bfe6ff", "left");
  for (var i = 0; i < SG.CAN_MAX; i++) {
    ctx.fillStyle = i < state.can ? "#4db8e8" : "rgba(255,255,255,0.18)";
    roundRect(ctx, 448 + i * 13, 30, 10, 12, 3); ctx.fill();
  }
  drawCalendar(ctx, state);
}

function drawCalendar(ctx, state) {
  var x = 600, y = 6, w = 668, h = 54;
  ctx.fillStyle = "#f7ead0";
  roundRect(ctx, x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = "#c9a86a"; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, "Year " + state.year + " · " + SG.seasonName(state.season) + " · Day " + state.day + " of 7", x + 12, y + 14, 13, "#5b3a1e", "left");
  drawWeatherIcon(ctx, state.weather, x + 296, y + 14, 15);
  text(ctx, SG.weatherLabel(state.weather) + " today · tomorrow: " + SG.weatherLabel(state.forecast), x + 330, y + 14, 12, "#7a5a34", "left");
  // Four season blocks of seven day cells.
  var seasonColors = ["#7ec850", "#f2c14e", "#e8833a", "#a8c8ec"];
  for (var s = 0; s < 4; s++) {
    var sx = x + 12 + s * 166;
    text(ctx, SG.SEASONS[s], sx, y + 33, 11, s === state.season ? "#5b3a1e" : "#a08a68", "left");
    for (var d = 0; d < SG.DAYS_PER_SEASON; d++) {
      var cx = sx + d * 21, cy = y + 40;
      var isToday = s === state.season && d === state.day - 1;
      var isPast = s < state.season || (s === state.season && d < state.day - 1);
      ctx.fillStyle = isToday ? "#ffd94d" : isPast ? seasonColors[s] : "#e6d9bc";
      roundRect(ctx, cx, cy, 17, 10, 3); ctx.fill();
      if (isToday) {
        ctx.strokeStyle = "#b85c38"; ctx.lineWidth = 2;
        roundRect(ctx, cx - 1.5, cy - 1.5, 20, 13, 4); ctx.stroke();
      }
    }
  }
}

// ---- the left panel: tools, seeds, harvest ----------------------------------

function drawToolIcon(ctx, tool, x, y) {
  if (tool === "hoe") {
    ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x - 8, y + 10); ctx.lineTo(x + 6, y - 6); ctx.stroke();
    ctx.fillStyle = "#9aa5ad";
    ctx.beginPath();
    ctx.moveTo(x + 3, y - 11); ctx.lineTo(x + 15, y - 7); ctx.lineTo(x + 11, y + 1); ctx.lineTo(x + 1, y - 3);
    ctx.closePath(); ctx.fill();
  } else if (tool === "can") {
    ctx.fillStyle = "#3f8fd2";
    roundRect(ctx, x - 12, y - 4, 20, 15, 3); ctx.fill();
    ctx.strokeStyle = "#3f8fd2"; ctx.lineWidth = 4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x + 6, y + 6); ctx.lineTo(x + 16, y + 10); ctx.stroke();
    ctx.fillStyle = "#2f6fa8";
    ctx.beginPath(); ctx.ellipse(x + 17, y + 11, 4.4, 3, 0.6, 0, 6.283); ctx.fill();
    ctx.strokeStyle = "#2f6fa8"; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(x - 2, y - 6, 6, Math.PI, 0); ctx.stroke();
    drawDroplet(ctx, x - 2, y + 4, 4, "#bfe6ff");
  } else {
    ctx.fillStyle = "#c99a54";
    ctx.beginPath();
    ctx.moveTo(x - 13, y - 3); ctx.lineTo(x + 13, y - 3); ctx.lineTo(x + 9, y + 11); ctx.lineTo(x - 9, y + 11);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#a1763a"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 11, y + 3); ctx.lineTo(x + 11, y + 3); ctx.stroke();
    ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(x, y - 4, 9, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = "#ff7a3c";
    ctx.beginPath(); ctx.arc(x - 4, y - 4, 4, 0, 6.283); ctx.fill();
    ctx.fillStyle = "#a8c8ec";
    ctx.beginPath(); ctx.arc(x + 4, y - 5, 3.6, 0, 6.283); ctx.fill();
  }
}

function panelHeader(ctx, label, y, iconFn) {
  if (iconFn) iconFn(ctx, 38, y);
  text(ctx, label, 58, y, 16, "#5b3a1e", "left");
  ctx.strokeStyle = "#d8c49a"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(24, y + 11); ctx.lineTo(300, y + 11); ctx.stroke();
}

function drawPanel(ctx, state, L) {
  ctx.fillStyle = "#f7ead0";
  roundRect(ctx, 12, 76, 300, 712, 10); ctx.fill();
  ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 3; ctx.stroke();

  panelHeader(ctx, "TOOLS", 94, function (c, x, y) { drawToolIcon(c, "hoe", x, y); });
  for (var i = 0; i < L.tools.length; i++) {
    var t = L.tools[i];
    var selected = state.tool === t.tool;
    ctx.fillStyle = selected ? "#cdeeb4" : "#fff8e6";
    roundRect(ctx, t.x, t.y, t.w, t.h, 7); ctx.fill();
    ctx.strokeStyle = selected ? "#4c9a3f" : "#d8c49a";
    ctx.lineWidth = selected ? 3 : 2; ctx.stroke();
    drawToolIcon(ctx, t.tool, t.x + 26, t.y + 19);
    text(ctx, t.label, t.x + 52, t.y + 19, 16, "#4a3220", "left");
    ctx.fillStyle = "#e6d9bc";
    roundRect(ctx, t.x + t.w - 34, t.y + 8, 24, 22, 5); ctx.fill();
    text(ctx, t.key, t.x + t.w - 22, t.y + 20, 14, "#7a5a34", "center");
    if (t.tool === "can") {
      text(ctx, state.can + "/" + SG.CAN_MAX, t.x + 196, t.y + 19, 14, state.can > 0 ? "#2f6fa8" : "#c0392b", "center");
    }
  }

  panelHeader(ctx, "SEEDS — tap to plant, + to buy", 250, function (c, x, y) {
    c.fillStyle = "#f7ead0";
    roundRect(c, x - 8, y - 10, 16, 20, 2); c.fill();
    c.strokeStyle = "#c9a86a"; c.lineWidth = 2; c.stroke();
    c.fillStyle = "#ff7a3c";
    c.beginPath(); c.arc(x, y - 2, 4, 0, 6.283); c.fill();
  });
  for (var s = 0; s < L.seeds.length; s++) {
    var row = L.seeds[s];
    var crop = SG.cropById(row.cropId);
    var isSel = state.tool === "plant" && state.seedChoice === crop.id;
    var inSeason = SG.cropInSeason(crop, state.season);
    ctx.fillStyle = isSel ? "#cdeeb4" : "#fff8e6";
    roundRect(ctx, row.x, row.y, row.w, row.h, 7); ctx.fill();
    ctx.strokeStyle = isSel ? "#4c9a3f" : "#d8c49a";
    ctx.lineWidth = isSel ? 3 : 2; ctx.stroke();
    SG.drawCrop(ctx, crop, 4, row.x + 30, row.y + 30, 40, 0, 0);
    text(ctx, crop.name, row.x + 58, row.y + 16, 15, "#4a3220", "left");
    text(ctx, "×" + state.seeds[crop.id] + " seeds · ripe in " + crop.daysToRipe + "d", row.x + 58, row.y + 33, 12, "#7a5a34", "left");
    if (inSeason) {
      drawStar(ctx, row.x + 62, row.y + 47, 6, "#f2b63b");
      text(ctx, "in season", row.x + 72, row.y + 47, 11, "#b87a1e", "left");
    } else {
      text(ctx, "loves " + SG.seasonName(crop.bestSeason), row.x + 58, row.y + 47, 11, "#a08a68", "left");
    }
    var afford = state.coins >= crop.seedPrice;
    ctx.fillStyle = afford ? "#4c9a3f" : "#b9b0a0";
    if (state.shopPulse > 0 && isSel) {
      ctx.fillStyle = "#63c255";
    }
    roundRect(ctx, row.buy.x, row.buy.y, row.buy.w, row.buy.h, 6); ctx.fill();
    text(ctx, "+ " + crop.seedPrice + "c", row.buy.x + row.buy.w / 2, row.buy.y + row.buy.h / 2 + 1, 14, "#ffffff", "center");
  }

  panelHeader(ctx, "HARVEST — sell for coins", 534, function (c, x, y) { drawToolIcon(c, "basket", x, y); });
  for (var hI = 0; hI < L.harvest.length; hI++) {
    var hRow = L.harvest[hI];
    var hCrop = SG.cropById(hRow.cropId);
    var count = state.harvest[hCrop.id];
    ctx.fillStyle = count > 0 ? "#fff3d6" : "#fff8e6";
    roundRect(ctx, hRow.x, hRow.y, hRow.w, hRow.h, 7); ctx.fill();
    ctx.strokeStyle = "#d8c49a"; ctx.lineWidth = 2; ctx.stroke();
    SG.drawCrop(ctx, hCrop, 4, hRow.x + 26, hRow.y + 21, 32, 0, 0);
    text(ctx, hCrop.name, hRow.x + 48, hRow.y + 14, 14, "#4a3220", "left");
    var val = SG.saleValue(hCrop, state.season);
    text(ctx, "×" + count + " · " + val + "c each" + (state.season === hCrop.bestSeason ? " ★" : ""), hRow.x + 48, hRow.y + 29, 12, "#7a5a34", "left");
    ctx.fillStyle = count > 0 ? "#e8833a" : "#b9b0a0";
    roundRect(ctx, hRow.sell.x, hRow.sell.y, hRow.sell.w, hRow.sell.h, 6); ctx.fill();
    text(ctx, count > 0 ? "Sell +" + val * count + "c" : "Sell", hRow.sell.x + hRow.sell.w / 2, hRow.sell.y + hRow.sell.h / 2 + 1, 13, "#ffffff", "center");
  }

  // Sleep button and the Bloom Festival goal.
  ctx.fillStyle = "#3f6fa8";
  roundRect(ctx, L.sleep.x, L.sleep.y, L.sleep.w, L.sleep.h, 7); ctx.fill();
  text(ctx, "Sleep → tomorrow (" + SG.weatherLabel(state.forecast) + ")", L.sleep.x + L.sleep.w / 2, L.sleep.y + 16, 14, "#ffffff", "center");
  var fy = 768;
  text(ctx, state.festivalDone ? "Bloom Festival ready!" : "Bloom Festival: earn " + state.earned + "/" + SG.FESTIVAL_GOAL + "c", 24, fy, 12, "#7a5a34", "left");
  ctx.fillStyle = "#e6d9bc";
  roundRect(ctx, 24, fy + 8, 276, 7, 3); ctx.fill();
  ctx.fillStyle = "#e8833a";
  roundRect(ctx, 24, fy + 8, 276 * Math.min(1, state.earned / SG.FESTIVAL_GOAL), 7, 3); ctx.fill();
}

// ---- message bar and day light ------------------------------------------------

function contextHint(state) {
  var f = SG.focusTile(state);
  if (!f) return "WASD / arrows to walk · click a bed to work it · 1-3 tools · 4-7 seeds · Space to use";
  var tile = SG.tileAt(state, f.x, f.y);
  if (!tile.tilled) return "Wild grass. Hoe it (1) to make a bed.";
  if (!tile.crop) {
    if (state.tool === "plant") return "Empty bed. Space or click to plant " + SG.cropById(state.seedChoice).name + ".";
    return "Empty bed. Pick a seed packet (4-7) and plant.";
  }
  var crop = SG.cropById(tile.crop);
  var stage = SG.STAGE_NAMES[SG.stageOf(tile.progress)];
  if (tile.progress >= 1) return crop.name + " is ripe! Basket (3), then Space or click to harvest.";
  var soil = tile.moisture > 0.3 ? "soil moist" : "soil dry — water it!";
  return crop.name + " · " + stage + " · " + soil + " · " + Math.round(tile.progress * 100) + "% grown";
}

function drawMessageBar(ctx, state) {
  ctx.fillStyle = "rgba(46,32,14,0.88)";
  roundRect(ctx, 324, 748, 944, 40, 9); ctx.fill();
  var msg = state.messageT > 0 ? state.message : contextHint(state);
  text(ctx, msg, 796, 769, 16, "#f7ead0", "center");
}

function drawDayLight(ctx, state) {
  var pal = SG.PALETTES[state.season];
  ctx.fillStyle = pal.tint;
  ctx.fillRect(316, 66, SG.W - 316, SG.H - 66);
  var c = state.dayClock;
  var evening = Math.max(0, (c - 0.72) / 0.28);
  if (evening > 0) {
    ctx.fillStyle = "rgba(255,140,60," + (evening * 0.16) + ")";
    ctx.fillRect(316, 66, SG.W - 316, SG.H - 66);
  }
  if (state.weather === "rain") {
    ctx.fillStyle = "rgba(90,120,160,0.14)";
    ctx.fillRect(316, 66, SG.W - 316, SG.H - 66);
  }
  if (state.nightFade > 0) {
    ctx.fillStyle = "rgba(10,14,40," + (state.nightFade * 0.85) + ")";
    ctx.fillRect(0, 0, SG.W, SG.H);
    if (state.nightFade > 0.4) {
      text(ctx, SG.seasonName(state.season) + " · Day " + state.day, SG.W / 2, SG.H / 2 - 12, 34, "#f7ead0", "center");
      text(ctx, SG.weatherLabel(state.weather) + " today", SG.W / 2, SG.H / 2 + 22, 19, "#bfe6ff", "center");
    }
  }
}

// ---- the frame -----------------------------------------------------------------

SG.render = function (ctx, state) {
  var L = SG.computeLayout();
  drawGround(ctx, state);
  drawFence(ctx, state);
  for (var y = 0; y < SG.ROWS; y++)
    for (var x = 0; x < SG.COLS; x++)
      drawBed(ctx, state, x, y);
  drawFocus(ctx, state);
  drawTree(ctx, state);
  drawWell(ctx, state);
  drawGardener(ctx, state);
  drawButterflies(ctx, state);
  drawParticles(ctx, state);
  drawDayLight(ctx, state);
  drawTopBar(ctx, state);
  drawPanel(ctx, state, L);
  drawMessageBar(ctx, state);
  drawCoinsAndFloaters(ctx, state);
  return L;
};
