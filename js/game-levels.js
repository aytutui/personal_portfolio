function makeRunway({
  count,
  firstX = 0,
  step,
  width,
  baseY,
  offsets,
  prefix,
  kind,
  movingEvery = 0,
  disappearingEvery = 0,
}) {
  return Array.from({ length: count }, (_, index) => {
    const platform = {
      id: `${prefix}-${index}`,
      x: firstX + index * step,
      y: baseY + offsets[index % offsets.length],
      w: width,
      h: 22,
      kind,
    };

    if (movingEvery && index > 2 && index % movingEvery === 0) {
      platform.motion = {
        axis: "x",
        amplitude: 38,
        speed: 0.9 + (index % 3) * 0.12,
        phase: index * 0.7,
      };
    } else if (disappearingEvery && index > 2 && index % disappearingEvery === 0) {
      platform.disappears = {
        period: 4.2,
        visibleFor: 2.8,
        phase: index * 0.53,
      };
    }

    return platform;
  });
}

function coinsAlong(platforms, every, lift = 72) {
  return platforms
    .filter((_, index) => index > 2 && index % every === 0)
    .map((platform, index) => ({
      id: `coin-${platform.id}`,
      x: platform.x + platform.w / 2,
      y: platform.y - lift - (index % 2) * 16,
      radius: 11,
    }));
}

const pianoPlatforms = makeRunway({
  count: 57,
  step: 224,
  width: 200,
  baseY: 396,
  offsets: [0, -12, 8, -4, 14, -8],
  prefix: "piano-key",
  kind: "piano",
});

const codePlatforms = makeRunway({
  count: 55,
  step: 232,
  width: 210,
  baseY: 390,
  offsets: [0, -14, 6, 12, -8],
  prefix: "code-block",
  kind: "code",
});

const examPlatforms = makeRunway({
  count: 55,
  step: 236,
  width: 210,
  baseY: 392,
  offsets: [0, -10, 12, -6, 8],
  prefix: "exam-platform",
  kind: "exam",
  movingEvery: 9,
  disappearingEvery: 7,
});

examPlatforms[8].label = "1400";
examPlatforms[27].label = "645.9";

const bugs = codePlatforms
  .filter((_, index) => index > 4 && index % 8 === 0)
  .map((platform, index) => ({
    id: `bug-${index}`,
    x: platform.x + platform.w / 2,
    y: platform.y - 14,
    patrol: 48,
    speed: 1.4 + (index % 3) * 0.18,
    phase: index * 0.9,
  }));

const towerXs = [360, 500, 300, 465, 340, 540, 320, 470, 350, 525, 295, 450, 365, 530, 310, 480, 345, 515, 300, 455, 360, 470];
const towerPlatforms = Array.from({ length: 50 }, (_, index) => {
  const platform = {
    id: `tower-step-${index}`,
    x: towerXs[index % towerXs.length],
    y: 2280 - index * 42,
    w: 200,
    h: 22,
    kind: "tower",
  };

  if (index > 1 && index % 5 === 2) {
    platform.motion = {
      axis: "x",
      amplitude: 42,
      speed: 0.85,
      phase: index * 0.65,
    };
  }
  return platform;
});

export const LEVELS = [
  {
    id: "piano-keys",
    title: "Piano Keys",
    kind: "piano",
    width: 57 * 224 + 400,
    height: 620,
    platforms: pianoPlatforms,
    hazards: [],
    coins: coinsAlong(pianoPlatforms, 6, 70),
    spawn: { x: 38, y: pianoPlatforms[0].y - 52, platformId: pianoPlatforms[0].id },
    goalX: pianoPlatforms.at(-1).x + pianoPlatforms.at(-1).w - 40,
    goalPlatformId: pianoPlatforms.at(-1).id,
  },
  {
    id: "code-blocks",
    title: "Code Blocks",
    kind: "code",
    width: 55 * 232 + 400,
    height: 620,
    platforms: codePlatforms,
    hazards: bugs,
    coins: coinsAlong(codePlatforms, 7, 86),
    spawn: { x: 38, y: codePlatforms[0].y - 52, platformId: codePlatforms[0].id },
    goalX: codePlatforms.at(-1).x + codePlatforms.at(-1).w - 40,
    goalPlatformId: codePlatforms.at(-1).id,
  },
  {
    id: "exam-hall",
    title: "Exam Hall",
    kind: "exam",
    width: 55 * 236 + 400,
    height: 620,
    platforms: examPlatforms,
    hazards: [],
    coins: coinsAlong(examPlatforms, 4, 82),
    spawn: { x: 38, y: examPlatforms[0].y - 52, platformId: examPlatforms[0].id },
    goalX: examPlatforms.at(-1).x + examPlatforms.at(-1).w - 40,
    goalPlatformId: examPlatforms.at(-1).id,
  },
  {
    id: "ada-tower",
    title: "ADA Tower",
    kind: "tower",
    width: 960,
    height: 2400,
    platforms: towerPlatforms,
    hazards: [],
    coins: towerPlatforms
      .filter((_, index) => index > 1 && index % 3 === 0)
      .map((platform, index) => ({
        id: `tower-coin-${index}`,
        x: platform.x + platform.w / 2,
        y: platform.y - 56,
        radius: 11,
      })),
    spawn: { x: towerPlatforms[0].x + 45, y: towerPlatforms[0].y - 52, platformId: towerPlatforms[0].id },
    goalX: towerPlatforms.at(-1).x + 80,
    goalPlatformId: towerPlatforms.at(-1).id,
  },
];
