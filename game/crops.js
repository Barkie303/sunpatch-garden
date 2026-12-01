// crops.js — the four Sunpatch crops: what they cost, how fast they grow,
// which seasons they love, and how their growth stages are read.

var SG = window.SG || (window.SG = {});

SG.SEASONS = ["Spring", "Summer", "Autumn", "Winter"];
SG.DAYS_PER_SEASON = 7;
SG.DAY_SECONDS = 100; // one in-game day of real time

// seasonLove: growth multiplier per season index (0 Spring .. 3 Winter).
// bestSeason: harvesting then pays a 50% season bonus.
SG.CROPS = [
  {
    id: "sunberry", name: "Sunberry", short: "Sunberry",
    seedPrice: 4, sellPrice: 11, daysToRipe: 3,
    bestSeason: 0, seasonLove: [1.3, 1.0, 0.55, 0.25],
    leaf: "#3f9e4d", leafDark: "#2c7a38", fruit: "#ff7a3c", fruitDark: "#e8542a",
    blossom: "#ffd9e8", blurb: "Sweet orange berries. Loves Spring."
  },
  {
    id: "lettuce", name: "Cloud Lettuce", short: "Lettuce",
    seedPrice: 3, sellPrice: 8, daysToRipe: 2,
    bestSeason: 0, seasonLove: [1.3, 0.8, 1.15, 0.5],
    leaf: "#9fd97a", leafDark: "#6fb84e", fruit: "#d8f3b0", fruitDark: "#a8d97a",
    blossom: "#ffffff", blurb: "Fluffy and quick. Spring and Autumn."
  },
  {
    id: "pepper", name: "Ember Pepper", short: "Pepper",
    seedPrice: 7, sellPrice: 19, daysToRipe: 4,
    bestSeason: 1, seasonLove: [0.7, 1.35, 0.6, 0.2],
    leaf: "#2e8b57", leafDark: "#1f6b40", fruit: "#e63b2e", fruitDark: "#b81f14",
    blossom: "#fff6e0", blurb: "Warm red peppers. A Summer crop."
  },
  {
    id: "melon", name: "Moonmelon", short: "Melon",
    seedPrice: 9, sellPrice: 27, daysToRipe: 5,
    bestSeason: 1, seasonLove: [0.75, 1.3, 1.05, 0.2],
    leaf: "#4fae8f", leafDark: "#357a63", fruit: "#a8c8ec", fruitDark: "#6f9fd8",
    blossom: "#eaf2ff", blurb: "Pale blue melons. Slow, but precious."
  }
];

SG.cropById = function (id) {
  for (var i = 0; i < SG.CROPS.length; i++) if (SG.CROPS[i].id === id) return SG.CROPS[i];
  return null;
};

// Growth stages a player can see: seeds, sprout, leafy, budding, ripe.
SG.STAGE_NAMES = ["Seeds", "Sprout", "Leafy", "Budding", "Ripe"];

SG.stageOf = function (progress) {
  if (progress >= 1) return 4;
  if (progress >= 0.62) return 3;
  if (progress >= 0.32) return 2;
  if (progress >= 0.08) return 1;
  return 0;
};

SG.seasonName = function (index) {
  return SG.SEASONS[((index % 4) + 4) % 4];
};

// A crop is "in season" when the season grows it at full speed or better.
SG.cropInSeason = function (crop, seasonIndex) {
  return crop.seasonLove[seasonIndex] >= 1.0;
};

// Sale value of one harvested crop, with the season bonus in its best season.
SG.saleValue = function (crop, seasonIndex) {
  var bonus = seasonIndex === crop.bestSeason ? 1.5 : 1;
  return Math.round(crop.sellPrice * bonus);
};
