export const GAP_SCALE = 1.28;
export const PLATFORM_WIDTH_SCALE = 0.9;
export const CHILL_GAP_SCALE = 1;
export const CHILL_PLATFORM_WIDTH_SCALE = 1;

function makeRunway({
  count,
  firstX = 0,
  step,
  width,
  baseY,
  offsets,
  prefix,
  kind,
  gapScale,
  widthScale,
  movingEvery = 0,
  disappearingEvery = 0,
}) {
  const scaledWidth = width * widthScale;
  const scaledGap = (step - width) * gapScale;
  const scaledStep = scaledWidth + scaledGap;

  return Array.from({ length: count }, (_, index) => {
    const platform = {
      id: `${prefix}-${index}`,
      x: firstX + index * scaledStep,
      y: baseY + offsets[index % offsets.length] * gapScale,
      w: scaledWidth,
      h: 22,
      kind,
    };

    if (movingEvery && index > 2 && index % movingEvery === 0) {
      platform.motion = {
        axis: "x",
        amplitude: 22,
        speed: 0.7 + (index % 3) * 0.08,
        phase: index * 0.7,
      };
    } else if (disappearingEvery && index > 2 && index % disappearingEvery === 0) {
      platform.disappears = {
        period: 4.2,
        visibleFor: 3.8,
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

function createLevels(gapScale, widthScale) {
  const pianoPlatforms = makeRunway({
    count: 35,
    step: 224,
    width: 200,
    baseY: 396,
    offsets: [0, -12, 8, -4, 14, -8],
    prefix: "piano-key",
    kind: "piano",
    gapScale,
    widthScale,
  });

  const codePlatforms = makeRunway({
    count: 34,
    step: 232,
    width: 210,
    baseY: 390,
    offsets: [0, -14, 6, 12, -8],
    prefix: "code-block",
    kind: "code",
    gapScale,
    widthScale,
  });
  const switchIndexes = [7, 15];
  const codeCheckpointIndexes = [7, 15, 21, 27, 33];
  codePlatforms.forEach((platform, index) => {
    platform.group = index < 8 ? "if" : index < 16 ? "else" : "if";
    if (switchIndexes.includes(index)) {
      platform.group = null;
    }
  });
  const codeSwitches = switchIndexes.map((platformIndex, index) => {
    const platform = codePlatforms[platformIndex];
    return {
      id: `switch-${index}`,
      platformId: platform.id,
      x: platform.x + platform.w / 2,
      y: platform.y - 14,
      label: index % 2 === 0 ? "else" : "if",
      nextGroup: index % 2 === 0 ? "else" : "if",
    };
  });

  const examPlatforms = makeRunway({
    count: 34,
    step: 236,
    width: 210,
    baseY: 392,
    offsets: [0, -10, 12, -6, 8],
    prefix: "exam-platform",
    kind: "exam",
    gapScale,
    widthScale,
    movingEvery: 11,
    disappearingEvery: 12,
  });
  examPlatforms[8].label = "1400";
  examPlatforms[24].label = "645.9";

  const bugs = codePlatforms
    .filter((_, index) => index === 20 || index === 28)
    .map((platform, index) => ({
      id: `bug-${index}`,
      x: platform.x + platform.w / 2,
      y: platform.y - 14,
      patrol: 48,
      speed: 1.4 + (index % 3) * 0.18,
      phase: index * 0.9,
    }));

  const bossPlatform = examPlatforms[20];
  const examBoss = {
    id: "big-bug",
    x: bossPlatform.x + bossPlatform.w / 2,
    y: bossPlatform.y - 17,
    patrol: 26,
    speed: 0.55,
    phase: 0,
    isBoss: true,
    hits: 0,
    defeated: false,
  };

  const baseTowerXs = [360, 500, 300, 465, 340, 540, 320, 470, 350, 525, 295, 450, 365, 530, 310, 480, 345, 515, 300, 455, 360, 470];
  const towerHeight = 2400;
  const towerStartY = towerHeight - 120;
  const towerWidth = 200 * widthScale;
  const towerPlatforms = Array.from({ length: 31 }, (_, index) => {
    const platform = {
      id: `tower-step-${index}`,
      x: 360 + (baseTowerXs[index % baseTowerXs.length] - 360) * gapScale,
      y: towerStartY - index * 42 * gapScale,
      w: towerWidth,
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

  return [
    {
      id: "piano-keys",
      title: "Piano Keys",
      kind: "piano",
      width: pianoPlatforms.at(-1).x + pianoPlatforms.at(-1).w + 400,
      height: 620,
      platforms: pianoPlatforms,
      hazards: [],
      coins: coinsAlong(pianoPlatforms, 6, 70),
      bonusPattern: [4, 8, 12, 16, 20].map((index) => pianoPlatforms[index].id),
      bonusCoins: pianoPlatforms.slice(24, 30).map((platform, index) => ({
        id: `piano-bonus-${index}`,
        x: platform.x + platform.w / 2,
        y: platform.y - 82,
        radius: 11,
      })),
      goldenNote: { x: pianoPlatforms[27].x + pianoPlatforms[27].w / 2, y: pianoPlatforms[27].y - 78 },
      checkpoints: [8, 16, 24, 32].map((index) => pianoPlatforms[index].id),
      spawn: { x: 38, y: pianoPlatforms[0].y - 52, platformId: pianoPlatforms[0].id },
      goalX: pianoPlatforms.at(-1).x + pianoPlatforms.at(-1).w - 40,
      goalPlatformId: pianoPlatforms.at(-1).id,
    },
    {
      id: "code-blocks",
      title: "Code Blocks",
      kind: "code",
      width: codePlatforms.at(-1).x + codePlatforms.at(-1).w + 400,
      height: 620,
      platforms: codePlatforms,
      hazards: bugs,
      coins: coinsAlong(codePlatforms, 5, 86),
      switches: codeSwitches,
      initialGroup: "if",
      goldenNote: { x: codePlatforms[20].x + codePlatforms[20].w / 2, y: codePlatforms[20].y - 82 },
      checkpoints: codeCheckpointIndexes.map((index) => codePlatforms[index].id),
      spawn: { x: 38, y: codePlatforms[0].y - 52, platformId: codePlatforms[0].id },
      goalX: codePlatforms.at(-1).x + codePlatforms.at(-1).w - 40,
      goalPlatformId: codePlatforms.at(-1).id,
    },
    {
      id: "exam-hall",
      title: "Exam Hall",
      kind: "exam",
      width: examPlatforms.at(-1).x + examPlatforms.at(-1).w + 400,
      height: 620,
      platforms: examPlatforms,
      hazards: [examBoss],
      coins: coinsAlong(examPlatforms, 3, 82),
      goldenNote: { x: examPlatforms[27].x + examPlatforms[27].w / 2, y: examPlatforms[27].y - 90 },
      checkpoints: [7, 15, 19, 23, 31].map((index) => examPlatforms[index].id),
      spawn: { x: 38, y: examPlatforms[0].y - 52, platformId: examPlatforms[0].id },
      goalX: examPlatforms.at(-1).x + examPlatforms.at(-1).w - 40,
      goalPlatformId: examPlatforms.at(-1).id,
    },
    {
      id: "ada-tower",
      title: "ADA Tower",
      kind: "tower",
      width: 960,
      height: towerHeight,
      platforms: towerPlatforms,
      hazards: [],
      coins: towerPlatforms
        .filter((_, index) => index > 1 && index % 2 === 0)
        .map((platform, index) => ({
          id: `tower-coin-${index}`,
          x: platform.x + platform.w / 2,
          y: platform.y - 56,
          radius: 11,
        })),
      goldenNote: { x: towerPlatforms[22].x + towerPlatforms[22].w / 2, y: towerPlatforms[22].y - 76 },
      checkpoints: [5, 11, 17, 23, 29].map((index) => towerPlatforms[index].id),
      windZones: [
        { x: 250, y: 1900, w: 360, h: 240, force: -440 },
        { x: 380, y: 1450, w: 300, h: 240, force: -500 },
        { x: 230, y: 900, w: 400, h: 230, force: -460 },
      ],
      spawn: { x: towerPlatforms[0].x + 45, y: towerPlatforms[0].y - 52, platformId: towerPlatforms[0].id },
      goalX: towerPlatforms.at(-1).x + 80,
      goalPlatformId: towerPlatforms.at(-1).id,
    },
  ];
}

export const LEVELS = createLevels(GAP_SCALE, PLATFORM_WIDTH_SCALE);
export const CHILL_LEVELS = createLevels(CHILL_GAP_SCALE, CHILL_PLATFORM_WIDTH_SCALE);

export function getLevelForMode(index, chillMode) {
  return (chillMode ? CHILL_LEVELS : LEVELS)[index];
}
