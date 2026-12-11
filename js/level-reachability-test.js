import { CHILL_LEVELS, LEVELS } from "./game-levels.js";

const STEPS_PER_SECOND = 240;
const SAFETY_FACTOR = 0.9;

async function readGamePhysics() {
  const response = await fetch(new URL("./game.js", import.meta.url));
  if (!response.ok) {
    throw new Error(`Could not read game physics (${response.status}).`);
  }
  const source = await response.text();
  const readConstant = (name) => {
    const match = source.match(new RegExp(`const ${name} = ([\\d_]+(?:\\.\\d+)?);`));
    if (!match) {
      throw new Error(`Could not find ${name} in game.js.`);
    }
    return Number(match[1].replaceAll("_", ""));
  };

  return {
    gravity: readConstant("GRAVITY"),
    jumpSpeed: readConstant("JUMP_SPEED"),
    moveSpeed: readConstant("MOVE_SPEED"),
    dashSpeed: readConstant("DASH_SPEED"),
    dashDuration: readConstant("DASH_DURATION_MS") / 1000,
  };
}

function maximumLandingTime(targetOffset, jumpCount, physics) {
  const step = 1 / STEPS_PER_SECOND;
  const firstFlightTime = (2 * physics.jumpSpeed) / physics.gravity;
  let longestTime = 0;
  const jumpTimes = jumpCount === 1
    ? [Infinity]
    : Array.from(
      { length: Math.ceil(firstFlightTime / step) + 1 },
      (_, index) => index * step,
    );

  for (const secondJumpTime of jumpTimes) {
    let y = 0;
    let velocityY = -physics.jumpSpeed;
    let jumpsUsed = 1;
    let time = 0;
    while (time < 4) {
      if (jumpsUsed === 1 && time >= secondJumpTime) {
        velocityY = -physics.jumpSpeed;
        jumpsUsed = 2;
      }
      velocityY += physics.gravity * step;
      y += velocityY * step;
      time += step;
      if (jumpsUsed === jumpCount && velocityY > 0 && y >= targetOffset) {
        longestTime = Math.max(longestTime, time);
        break;
      }
    }
  }

  return longestTime;
}

function getWorstHorizontalGap(platform, nextPlatform) {
  const gap = nextPlatform.x >= platform.x
    ? nextPlatform.x - (platform.x + platform.w)
    : platform.x - (nextPlatform.x + nextPlatform.w);
  const motionAllowance = (platform.motion?.amplitude ?? 0)
    + (nextPlatform.motion?.amplitude ?? 0);
  return Math.max(0, gap) + motionAllowance;
}

function checkLevel(level, mode, physics) {
  const platforms = level.platforms;
  return platforms.slice(1).map((nextPlatform, index) => {
    const platform = platforms[index];
    const horizontalGap = getWorstHorizontalGap(platform, nextPlatform);
    const verticalOffset = nextPlatform.y - platform.y;
    const rise = Math.max(0, -verticalOffset);
    const singleJumpTime = maximumLandingTime(verticalOffset, 1, physics);
    const doubleJumpTime = maximumLandingTime(verticalOffset, 2, physics);
    const singleJumpDistance = singleJumpTime * physics.moveSpeed;
    const doubleJumpDistance = doubleJumpTime * physics.moveSpeed;
    const dashDistance = doubleJumpDistance
      + (physics.dashSpeed - physics.moveSpeed) * physics.dashDuration;
    const safeSingleJumpDistance = singleJumpDistance * SAFETY_FACTOR;
    const safeDoubleJumpDistance = doubleJumpDistance * SAFETY_FACTOR;
    const safeDashDistance = dashDistance * SAFETY_FACTOR;
    const safeVerticalRise = 2 * (physics.jumpSpeed ** 2 / (2 * physics.gravity)) * SAFETY_FACTOR;

    return {
      mode,
      stage: level.title,
      from: platform.id,
      to: nextPlatform.id,
      horizontalGap: Number(horizontalGap.toFixed(1)),
      rise: Number(rise.toFixed(1)),
      singleJump: Number(singleJumpDistance.toFixed(1)),
      safeSingleJump: Number(safeSingleJumpDistance.toFixed(1)),
      doubleJump: Number(doubleJumpDistance.toFixed(1)),
      doubleJumpWithDash: Number(dashDistance.toFixed(1)),
      safeDoubleJump: Number(safeDoubleJumpDistance.toFixed(1)),
      safeDoubleJumpWithDash: Number(safeDashDistance.toFixed(1)),
      safeVerticalRise: Number(safeVerticalRise.toFixed(1)),
      passSingleJump: horizontalGap <= safeSingleJumpDistance && rise <= physics.jumpSpeed ** 2 / (2 * physics.gravity) * SAFETY_FACTOR,
      pass: horizontalGap <= safeDoubleJumpDistance && rise <= safeVerticalRise,
      passWithDash: horizontalGap <= safeDashDistance && rise <= safeVerticalRise,
    };
  });
}

export async function runReachabilityTest() {
  const physics = await readGamePhysics();
  return [
    ...LEVELS.flatMap((level) => checkLevel(level, "normal", physics)),
    ...CHILL_LEVELS.flatMap((level) => checkLevel(level, "Chill", physics)),
  ];
}
