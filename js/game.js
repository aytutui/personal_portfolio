import { GAME_FACTS, FINAL_FACT } from "./game-facts.js";
import { LEVELS } from "./game-levels.js";

const VIEW_WIDTH = 960;
const FIXED_STEP = 1 / 120;
const GRAVITY = 1_650;
const JUMP_SPEED = 760;
const MOVE_SPEED = 290;
const COYOTE_MS = 110;
const JUMP_BUFFER_MS = 125;
const PLAYER_WIDTH = 34;
const PLAYER_HEIGHT = 42;
const STORAGE_KEYS = {
  bestTime: "ayanObbyBestTime",
  muted: "ayanObbyMuted",
};
const NOTE_FREQUENCIES = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33];
const COLORS = {
  ink: "#302f2d",
  muted: "#66645f",
  blue: "#5f73a8",
  darkBlue: "#465b91",
  paleBlue: "#e8edf7",
  cream: "#f4f1e9",
  white: "#fbfaf6",
  border: "#c9cedb",
  green: "#4c8a75",
  gold: "#d8a84e",
  black: "#343641",
};

const startPanel = document.querySelector("#game-start");
const gameScreen = document.querySelector("#game-screen");
const gameStage = document.querySelector("#game-stage");
const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");
const playButton = document.querySelector("#play-button");
const playAgainButton = document.querySelector("#play-again-button");
const startMuteButton = document.querySelector("#start-mute-button");
const gameMuteButton = document.querySelector("#game-mute-button");
const pauseButton = document.querySelector("#pause-button");
const resumeButton = document.querySelector("#resume-button");
const continueButton = document.querySelector("#continue-button");
const pauseOverlay = document.querySelector("#pause-overlay");
const factOverlay = document.querySelector("#fact-overlay");
const finalOverlay = document.querySelector("#final-overlay");
const stageLabel = document.querySelector("#stage-label");
const timerLabel = document.querySelector("#timer-label");
const respawnLabel = document.querySelector("#respawn-label");
const coinLabel = document.querySelector("#coin-label");
const bestTimeStart = document.querySelector("#best-time-start");
const factCopy = document.querySelector("#fact-copy");
const finalFact = document.querySelector("#final-fact");
const finalTime = document.querySelector("#final-time");
const finalRespawns = document.querySelector("#final-respawns");
const visitorCount = document.querySelector("#visitor-count");
const finalConfetti = document.querySelector("#final-confetti");
const gameStatus = document.querySelector("#game-status");
const touchButtons = document.querySelectorAll("[data-control]");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let mode = "start";
let stageIndex = 0;
let level = null;
let runtimePlatforms = [];
let runtimeHazards = [];
let runtimeCoins = [];
let player = null;
let cameraX = 0;
let cameraY = 0;
let viewWidth = VIEW_WIDTH;
let viewHeight = 540;
let pixelRatio = 1;
let accumulator = 0;
let lastFrameTime = 0;
let animationFrameId = 0;
let visitorFrameId = 0;
let stageTime = 0;
let elapsedTime = 0;
let respawnCount = 0;
let points = 0;
let currentHudSecond = -1;
let currentHudStage = -1;
let storageWarningShown = false;
let muted = readPreference(STORAGE_KEYS.muted) === "true";
let audioContext = null;
let lastLandedPlatform = null;
const pressed = new Set();
const heldTouchControls = new Map();
let bestTime = readBestTime();

if (gameStatus && bestTimeStart && gameMuteButton && startMuteButton) {
  finalFact.textContent = FINAL_FACT;
  updateMuteButtons();
  updateBestTimeLabels();
}

function showStatus(message) {
  if (gameStatus) {
    const warning = storageWarningShown
      ? "Browser storage is unavailable; best time and sound preference may not be saved."
      : "";
    gameStatus.textContent = [message, warning].filter(Boolean).join(" ");
  }
}

function showStorageWarning() {
  if (!storageWarningShown) {
    storageWarningShown = true;
    showStatus("");
  }
}

function readPreference(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    showStorageWarning();
    return null;
  }
}

function savePreference(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    showStorageWarning();
  }
}

function readBestTime() {
  const saved = readPreference(STORAGE_KEYS.bestTime);
  const parsed = Number(saved);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function formatTime(seconds) {
  const wholeSeconds = Math.floor(seconds);
  const minutes = Math.floor(wholeSeconds / 60);
  const remainder = wholeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

function updateBestTimeLabels() {
  const label = bestTime === null ? "Not set" : formatTime(bestTime / 1000);
  bestTimeStart.textContent = label;
}

function updateMuteButtons() {
  const label = muted ? "Unmute sound" : "Mute sound";
  for (const button of [startMuteButton, gameMuteButton]) {
    button.textContent = label;
    button.setAttribute("aria-pressed", String(muted));
  }
}

function toggleMute() {
  muted = !muted;
  savePreference(STORAGE_KEYS.muted, String(muted));
  updateMuteButtons();

  if (!muted && mode === "playing") {
    activateAudio();
  }
}

function activateAudio() {
  if (muted || audioContext) {
    if (audioContext?.state === "suspended") {
      audioContext.resume().catch(() => showStatus("Audio could not be started in this browser."));
    }
    return;
  }

  const AudioContextConstructor = window.AudioContext;
  if (!AudioContextConstructor) {
    showStatus("Web Audio is not available in this browser. You can still play without sound.");
    return;
  }

  try {
    audioContext = new AudioContextConstructor();
    if (audioContext.state === "suspended") {
      audioContext.resume().catch(() => showStatus("Audio could not be started in this browser."));
    }
  } catch {
    showStatus("Audio could not be started in this browser. You can still play without sound.");
  }
}

function playPianoNote(platformId) {
  if (muted || !audioContext || audioContext.state !== "running") {
    return;
  }

  const noteIndex = Math.abs(hashString(platformId)) % NOTE_FREQUENCIES.length;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const now = audioContext.currentTime;

  oscillator.type = "sine";
  oscillator.frequency.value = NOTE_FREQUENCIES[noteIndex];
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.12, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.addEventListener("ended", () => {
    oscillator.disconnect();
    gain.disconnect();
  }, { once: true });
  oscillator.start(now);
  oscillator.stop(now + 0.23);
}

function hashString(value) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }
  return hash;
}

function setupStage(index) {
  stageIndex = index;
  level = LEVELS[stageIndex];
  stageTime = 0;
  runtimePlatforms = level.platforms.map((platform) => ({
    ...platform,
    baseX: platform.x,
    baseY: platform.y,
    previousX: platform.x,
    visible: true,
  }));
  runtimeHazards = level.hazards.map((hazard) => ({ ...hazard }));
  runtimeCoins = level.coins.map((coin) => ({ ...coin, collected: false }));
  const spawnPlatform = runtimePlatforms.find((platform) => platform.id === level.spawn.platformId);

  player = {
    x: level.spawn.x,
    y: level.spawn.y,
    vx: 0,
    vy: 0,
    width: PLAYER_WIDTH,
    height: PLAYER_HEIGHT,
    grounded: true,
    platformId: spawnPlatform?.id ?? null,
    jumpCount: 0,
    coyoteSeconds: 0,
    jumpBufferSeconds: 0,
    respawnFade: 1,
  };
  cameraX = 0;
  cameraY = 0;
  lastLandedPlatform = null;
  updateHud(true);
}

function beginGame() {
  cancelAnimationFrame(visitorFrameId);
  visitorCount.textContent = "0";
  finalConfetti.replaceChildren();
  clearInput();
  elapsedTime = 0;
  respawnCount = 0;
  points = 0;
  accumulator = 0;
  setupStage(0);
  startPanel.hidden = true;
  gameScreen.hidden = false;
  setOverlayVisibility("pause", false);
  setOverlayVisibility("fact", false);
  setOverlayVisibility("final", false);
  mode = "playing";
  showStatus("");
  activateAudio();
  resizeCanvas();
  canvas.focus({ preventScroll: true });
  startLoop();
}

function updateHud(force = false) {
  const second = Math.floor(elapsedTime);
  if (force || second !== currentHudSecond) {
    timerLabel.textContent = formatTime(elapsedTime);
    currentHudSecond = second;
  }

  if (force || currentHudStage !== stageIndex) {
    stageLabel.textContent = `${stageIndex + 1} / ${LEVELS.length} · ${level.title}`;
    currentHudStage = stageIndex;
  }

  respawnLabel.textContent = String(respawnCount);
  coinLabel.textContent = String(points);
}

function setOverlayVisibility(name, visible) {
  const overlays = {
    pause: pauseOverlay,
    fact: factOverlay,
    final: finalOverlay,
  };
  overlays[name].hidden = !visible;
}

function pauseGame(shouldFocus = true) {
  if (mode !== "playing") {
    return;
  }
  mode = "paused";
  setOverlayVisibility("pause", true);
  pauseButton.textContent = "Resume";
  if (shouldFocus) {
    resumeButton.focus({ preventScroll: true });
  }
}

function resumeGame() {
  if (mode !== "paused") {
    return;
  }
  mode = "playing";
  setOverlayVisibility("pause", false);
  pauseButton.textContent = "Pause";
  canvas.focus({ preventScroll: true });
  startLoop();
}

function showFact() {
  mode = "fact";
  factCopy.textContent = GAME_FACTS[stageIndex].text;
  showStatus(`Fact unlocked: ${GAME_FACTS[stageIndex].text}`);
  setOverlayVisibility("fact", true);
  continueButton.focus({ preventScroll: true });
}

function continueAfterFact() {
  setOverlayVisibility("fact", false);

  if (stageIndex === LEVELS.length - 1) {
    finishGame();
    return;
  }

  setupStage(stageIndex + 1);
  mode = "playing";
  canvas.focus({ preventScroll: true });
  showStatus(`Checkpoint reached: ${level.title}.`);
  startLoop();
}

function finishGame() {
  mode = "final";
  setOverlayVisibility("final", true);
  finalTime.textContent = formatTime(elapsedTime);
  finalRespawns.textContent = String(respawnCount);
  const completedMilliseconds = Math.round(elapsedTime * 1000);
  const existingBest = readBestTime();
  if (existingBest === null || completedMilliseconds < existingBest) {
    bestTime = completedMilliseconds;
    updateBestTimeLabels();
    try {
      window.localStorage.setItem(STORAGE_KEYS.bestTime, String(completedMilliseconds));
    } catch {
      showStorageWarning();
    }
  }
  createFinalConfetti();
  playVisitorCounter();
  document.querySelector("#play-again-button").focus({ preventScroll: true });
  showStatus("You finished all four stages.");
}

function createFinalConfetti() {
  finalConfetti.replaceChildren();
  if (reducedMotion.matches) {
    return;
  }

  const colors = [COLORS.blue, COLORS.gold, COLORS.green, "#b56a78", "#8d7bb5"];
  for (let index = 0; index < 24; index += 1) {
    const piece = document.createElement("span");
    piece.className = "final-confetti-piece";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.backgroundColor = colors[index % colors.length];
    piece.style.animationDelay = `${Math.random() * 0.65}s`;
    piece.style.transform = `rotate(${Math.random() * 180}deg)`;
    finalConfetti.append(piece);
  }
}

function playVisitorCounter() {
  cancelAnimationFrame(visitorFrameId);
  const start = performance.now();
  const duration = reducedMotion.matches ? 0 : 850;
  const finalNumber = 100_000;

  function updateCounter(now) {
    const progress = duration === 0 ? 1 : Math.min((now - start) / duration, 1);
    const eased = 1 - (1 - progress) ** 3;
    visitorCount.textContent = Math.floor(finalNumber * eased).toLocaleString("en-US");
    if (progress < 1) {
      visitorFrameId = requestAnimationFrame(updateCounter);
    }
  }

  visitorCount.textContent = "0";
  visitorFrameId = requestAnimationFrame(updateCounter);
}

function completeStage() {
  showFact();
}

function respawn() {
  player.x = level.spawn.x;
  player.y = level.spawn.y;
  player.vx = 0;
  player.vy = 0;
  player.grounded = true;
  player.platformId = level.spawn.platformId;
  player.jumpCount = 0;
  player.coyoteSeconds = 0;
  player.jumpBufferSeconds = 0;
  player.respawnFade = 0;
  respawnCount += 1;
  updateHud(true);
  showStatus("Respawned at the stage checkpoint.");
}

function updateStageObjects(deltaSeconds) {
  for (const platform of runtimePlatforms) {
    platform.previousX = platform.x;
    if (platform.motion) {
      const { amplitude, speed, phase } = platform.motion;
      platform.x = platform.baseX + Math.sin(stageTime * speed + phase) * amplitude;
    }
    platform.visible = true;
    if (platform.disappears) {
      const { period, visibleFor, phase } = platform.disappears;
      const cyclePosition = ((stageTime + phase) % period + period) % period;
      platform.visible = cyclePosition < visibleFor;
    }
  }

  for (const hazard of runtimeHazards) {
    hazard.currentX = hazard.x + Math.sin(stageTime * hazard.speed + hazard.phase) * hazard.patrol;
    hazard.bob = Math.sin(stageTime * 5 + hazard.phase) * 2;
  }

  if (player.grounded && player.platformId) {
    const ridingPlatform = runtimePlatforms.find((platform) => platform.id === player.platformId);
    if (ridingPlatform && ridingPlatform.visible) {
      player.x += ridingPlatform.x - ridingPlatform.previousX;
    }
  }

  for (const coin of runtimeCoins) {
    if (coin.collected) {
      continue;
    }
    const centerX = player.x + player.width / 2;
    const centerY = player.y + player.height / 2;
    const dx = centerX - coin.x;
    const dy = centerY - (coin.y + Math.sin(stageTime * 3 + coin.x) * 4);
    if (dx * dx + dy * dy < (coin.radius + 22) ** 2) {
      coin.collected = true;
      points += 100;
      updateHud();
      showStatus(`Coin collected. ${points} points.`);
    }
  }
}

function updatePlayer(deltaSeconds) {
  const wasGrounded = player.grounded;
  if (wasGrounded) {
    player.coyoteSeconds = COYOTE_MS / 1000;
  } else {
    player.coyoteSeconds = Math.max(0, player.coyoteSeconds - deltaSeconds);
  }
  player.jumpBufferSeconds = Math.max(0, player.jumpBufferSeconds - deltaSeconds);

  const direction = Number(pressed.has("right")) - Number(pressed.has("left"));
  if (direction !== 0) {
    player.vx = direction * MOVE_SPEED;
  } else {
    player.vx *= Math.exp(-9 * deltaSeconds);
    if (Math.abs(player.vx) < 3) {
      player.vx = 0;
    }
  }

  if (player.jumpBufferSeconds > 0 && (wasGrounded || player.coyoteSeconds > 0 || player.jumpCount < 2)) {
    player.vy = -JUMP_SPEED;
    player.grounded = false;
    player.platformId = null;
    player.jumpCount += 1;
    player.coyoteSeconds = 0;
    player.jumpBufferSeconds = 0;
  }

  const previousBottom = player.y + player.height;
  player.vy += GRAVITY * deltaSeconds;
  player.x += player.vx * deltaSeconds;
  player.x = clamp(player.x, 0, level.width - player.width);
  player.y += player.vy * deltaSeconds;
  player.grounded = false;
  player.platformId = null;

  if (player.vy >= 0) {
    let landing = null;
    const currentBottom = player.y + player.height;
    for (const platform of runtimePlatforms) {
      if (!platform.visible || previousBottom > platform.y + 2 || currentBottom < platform.y) {
        continue;
      }
      if (player.x + player.width <= platform.x + 2 || player.x >= platform.x + platform.w - 2) {
        continue;
      }
      if (!landing || platform.y < landing.y) {
        landing = platform;
      }
    }

    if (landing) {
      player.y = landing.y - player.height;
      player.vy = 0;
      player.grounded = true;
      player.platformId = landing.id;
      player.jumpCount = 0;
      player.coyoteSeconds = COYOTE_MS / 1000;
      if (landing.kind === "piano" && lastLandedPlatform !== landing.id) {
        playPianoNote(landing.id);
      }
      lastLandedPlatform = landing.id;
    }
  }

  player.respawnFade = Math.min(1, player.respawnFade + deltaSeconds * 3.2);
}

function intersectsPlayer(x, y, width, height) {
  return player.x < x + width
    && player.x + player.width > x
    && player.y < y + height
    && player.y + player.height > y;
}

function testHazards() {
  for (const hazard of runtimeHazards) {
    const hazardX = hazard.currentX ?? hazard.x;
    if (intersectsPlayer(hazardX - 12, hazard.y - 12 + (hazard.bob ?? 0), 24, 21)) {
      respawn();
      return true;
    }
  }
  return false;
}

function checkStageGoal() {
  if (
    player.grounded
    && player.platformId === level.goalPlatformId
    && player.x + player.width >= level.goalX
  ) {
    completeStage();
    return true;
  }
  return false;
}

function update(deltaSeconds) {
  if (mode !== "playing") {
    return;
  }

  elapsedTime += deltaSeconds;
  stageTime += deltaSeconds;
  updateStageObjects(deltaSeconds);
  updatePlayer(deltaSeconds);

  if (testHazards()) {
    return;
  }
  if (player.y > level.height + 100) {
    respawn();
    return;
  }
  if (checkStageGoal()) {
    return;
  }

  const targetCameraX = player.x + player.width / 2 - viewWidth * 0.36;
  const maxCameraX = Math.max(0, level.width - viewWidth);
  cameraX = clamp(targetCameraX, 0, maxCameraX);
  const minCameraY = Math.min(0, level.height - viewHeight);
  const maxCameraY = Math.max(0, level.height - viewHeight);
  const targetCameraY = player.y + player.height / 2 - viewHeight * 0.67;
  cameraY = clamp(targetCameraY, minCameraY, maxCameraY);
  updateHud();
}

function clamp(value, minimum, maximum) {
  return Math.min(Math.max(value, minimum), maximum);
}

function roundedRectPath(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function drawBackground() {
  const gradient = context.createLinearGradient(0, 0, 0, viewHeight);
  gradient.addColorStop(0, "#e8edf7");
  gradient.addColorStop(1, "#f7f2e7");
  context.fillStyle = gradient;
  context.fillRect(0, 0, viewWidth, viewHeight);

  context.save();
  context.globalAlpha = 0.22;
  context.fillStyle = COLORS.white;
  for (let index = 0; index < 7; index += 1) {
    const x = (index * 177 - cameraX * 0.12) % (viewWidth + 170);
    const y = 55 + (index % 3) * Math.max(36, viewHeight * 0.07);
    context.beginPath();
    context.ellipse(x, y, 52, 18, 0, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();

  if (level.kind === "tower") {
    context.fillStyle = "rgb(95 115 168 / 8%)";
    for (let index = 0; index < 8; index += 1) {
      const x = 70 + index * 120;
      const y = viewHeight * 0.2 + (index % 3) * 36;
      context.fillRect(x, y, 36, Math.max(180, viewHeight * 0.6));
      context.fillStyle = "rgb(255 255 255 / 28%)";
      for (let row = 0; row < 5; row += 1) {
        context.fillRect(x + 9, y + 15 + row * 38, 7, 13);
        context.fillRect(x + 22, y + 15 + row * 38, 7, 13);
      }
      context.fillStyle = "rgb(95 115 168 / 8%)";
    }
  }
}

function drawFlag(x, platformY, active, isFinish = false) {
  const poleTop = platformY - 66;
  context.strokeStyle = active ? COLORS.green : COLORS.darkBlue;
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(x, platformY);
  context.lineTo(x, poleTop);
  context.stroke();
  context.fillStyle = active ? COLORS.green : (isFinish ? COLORS.gold : COLORS.blue);
  context.beginPath();
  context.moveTo(x + 2, poleTop + 1);
  context.lineTo(x + 31, poleTop + 10);
  context.lineTo(x + 2, poleTop + 21);
  context.closePath();
  context.fill();
  if (active) {
    context.fillStyle = "rgb(76 138 117 / 14%)";
    context.beginPath();
    context.arc(x + 4, platformY - 8, 24, 0, Math.PI * 2);
    context.fill();
  }
}

function drawPlatform(platform) {
  const faded = !platform.visible;
  context.save();
  context.globalAlpha = faded ? 0.18 : 1;
  context.fillStyle = "rgb(48 47 45 / 12%)";
  roundedRectPath(context, platform.x, platform.y + 6, platform.w, platform.h, 7);
  context.fill();

  if (platform.kind === "piano") {
    context.fillStyle = "#fffefa";
    roundedRectPath(context, platform.x, platform.y, platform.w, platform.h, 6);
    context.fill();
    context.strokeStyle = "#b9c1d4";
    context.lineWidth = 1.5;
    context.stroke();
    context.fillStyle = COLORS.black;
    for (let key = 0; key < 4; key += 1) {
      const blackX = platform.x + 24 + key * 42;
      roundedRectPath(context, blackX, platform.y, 13, 9, 2);
      context.fill();
    }
    context.strokeStyle = "#d8dce6";
    context.lineWidth = 1;
    for (let key = 1; key < 8; key += 1) {
      const lineX = platform.x + key * (platform.w / 8);
      context.beginPath();
      context.moveTo(lineX, platform.y + 9);
      context.lineTo(lineX, platform.y + platform.h - 1);
      context.stroke();
    }
  } else if (platform.kind === "code") {
    context.fillStyle = "#dce5f7";
    roundedRectPath(context, platform.x, platform.y, platform.w, platform.h, 6);
    context.fill();
    context.strokeStyle = "#a9b8d7";
    context.lineWidth = 1.5;
    context.stroke();
    context.fillStyle = COLORS.blue;
    context.fillRect(platform.x + 10, platform.y + 7, 7, 3);
    context.fillStyle = "#758e72";
    context.fillRect(platform.x + 22, platform.y + 7, 22 + (platform.x % 17), 3);
    context.fillStyle = "#bf8291";
    context.fillRect(platform.x + 10, platform.y + 14, 14, 3);
    context.fillStyle = "#758e72";
    context.fillRect(platform.x + 29, platform.y + 14, 35, 3);
  } else if (platform.kind === "exam") {
    context.fillStyle = "#f6f1e6";
    roundedRectPath(context, platform.x, platform.y, platform.w, platform.h, 6);
    context.fill();
    context.strokeStyle = "#c9bd9e";
    context.lineWidth = 1.5;
    context.stroke();
    if (platform.label) {
      context.fillStyle = COLORS.darkBlue;
      context.font = "700 14px Poppins, sans-serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(platform.label, platform.x + platform.w / 2, platform.y + 13);
    } else {
      context.fillStyle = "#c5b99d";
      context.fillRect(platform.x + 18, platform.y + 9, platform.w * 0.38, 3);
      context.fillRect(platform.x + platform.w * 0.56, platform.y + 9, platform.w * 0.22, 3);
    }
  } else {
    context.fillStyle = "#d7dff0";
    roundedRectPath(context, platform.x, platform.y, platform.w, platform.h, 6);
    context.fill();
    context.strokeStyle = "#9caecd";
    context.lineWidth = 1.5;
    context.stroke();
    context.fillStyle = "rgb(95 115 168 / 16%)";
    context.fillRect(platform.x + 9, platform.y + 6, platform.w - 18, 3);
  }
  context.restore();
}

function drawCoin(coin) {
  if (coin.collected) {
    return;
  }
  const y = coin.y + Math.sin(stageTime * 3 + coin.x) * 4;
  context.fillStyle = "rgb(216 168 78 / 18%)";
  context.beginPath();
  context.arc(coin.x, y, coin.radius + 6, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = COLORS.gold;
  context.beginPath();
  context.arc(coin.x, y, coin.radius, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#fff5d8";
  context.beginPath();
  context.arc(coin.x - 3, y - 3, 3, 0, Math.PI * 2);
  context.fill();
}

function drawBug(hazard) {
  const x = hazard.currentX ?? hazard.x;
  const y = hazard.y + (hazard.bob ?? 0);
  context.save();
  context.fillStyle = "#617554";
  context.beginPath();
  context.ellipse(x, y, 11, 7, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#394a37";
  context.beginPath();
  context.arc(x + 8, y - 2, 4, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#394a37";
  context.lineWidth = 1.5;
  for (const side of [-1, 1]) {
    for (let leg = 0; leg < 3; leg += 1) {
      context.beginPath();
      context.moveTo(x - 5 + leg * 5, y + side * 4);
      context.lineTo(x - 8 + leg * 6, y + side * 10);
      context.stroke();
    }
  }
  context.restore();
}

function drawPlayer() {
  const alpha = reducedMotion.matches ? 1 : player.respawnFade;
  context.save();
  context.globalAlpha = alpha;
  context.fillStyle = "rgb(48 47 45 / 14%)";
  context.beginPath();
  context.ellipse(player.x + player.width / 2, player.y + player.height + 4, 19, 5, 0, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = COLORS.blue;
  roundedRectPath(context, player.x, player.y, player.width, player.height, 9);
  context.fill();
  context.fillStyle = "#f8f6f1";
  context.beginPath();
  context.arc(player.x + 11, player.y + 16, 2.4, 0, Math.PI * 2);
  context.arc(player.x + 23, player.y + 16, 2.4, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#f8f6f1";
  context.lineWidth = 1.7;
  context.beginPath();
  context.arc(player.x + 17, player.y + 21, 5, 0.2, Math.PI - 0.2);
  context.stroke();
  context.restore();
}

function render() {
  if (!context || !player || !level) {
    return;
  }

  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  context.clearRect(0, 0, viewWidth, viewHeight);
  drawBackground();
  context.save();
  context.translate(-cameraX, -cameraY);

  for (const platform of runtimePlatforms) {
    drawPlatform(platform);
  }
  for (const coin of runtimeCoins) {
    drawCoin(coin);
  }
  for (const hazard of runtimeHazards) {
    drawBug(hazard);
  }

  const spawnPlatform = runtimePlatforms.find((platform) => platform.id === level.spawn.platformId);
  if (spawnPlatform) {
    drawFlag(spawnPlatform.x + 12, spawnPlatform.y, true);
  }
  const goalPlatform = runtimePlatforms.find((platform) => platform.id === level.goalPlatformId);
  if (goalPlatform) {
    drawFlag(level.goalX, goalPlatform.y, false, true);
  }
  drawPlayer();
  context.restore();
}

function resizeCanvas() {
  if (!canvas || canvas.clientWidth === 0) {
    return;
  }

  const bounds = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  pixelRatio = dpr;
  viewWidth = clamp(bounds.width * 1.35, 480, VIEW_WIDTH);
  viewHeight = viewWidth * (bounds.height / bounds.width);
  canvas.width = Math.round(viewWidth * dpr);
  canvas.height = Math.round(viewHeight * dpr);
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (level && player) {
    const maxCameraX = Math.max(0, level.width - viewWidth);
    cameraX = clamp(player.x + player.width / 2 - viewWidth * 0.36, 0, maxCameraX);
    const minCameraY = Math.min(0, level.height - viewHeight);
    const maxCameraY = Math.max(0, level.height - viewHeight);
    cameraY = clamp(player.y + player.height / 2 - viewHeight * 0.67, minCameraY, maxCameraY);
  }
  render();
}

function frame(timestamp) {
  animationFrameId = 0;
  if (!lastFrameTime) {
    lastFrameTime = timestamp;
  }
  const delta = Math.min((timestamp - lastFrameTime) / 1000, 0.1);
  lastFrameTime = timestamp;

  if (mode === "playing") {
    accumulator += delta;
    while (accumulator >= FIXED_STEP) {
      update(FIXED_STEP);
      accumulator -= FIXED_STEP;
      if (mode !== "playing") {
        accumulator = 0;
        break;
      }
    }
  } else {
    accumulator = 0;
  }

  render();
  if (mode === "playing") {
    animationFrameId = requestAnimationFrame(frame);
  }
}

function startLoop() {
  if (!animationFrameId) {
    lastFrameTime = 0;
    animationFrameId = requestAnimationFrame(frame);
  }
}

function clearInput() {
  pressed.clear();
  heldTouchControls.clear();
  for (const button of touchButtons) {
    button.classList.remove("is-pressed");
  }
}

function setJumpBuffer() {
  if (mode === "playing" && player) {
    player.jumpBufferSeconds = JUMP_BUFFER_MS / 1000;
  }
}

function handleKeyDown(event) {
  const key = event.key.toLowerCase();
  if (key === "escape" || key === "p") {
    if (mode === "playing") {
      event.preventDefault();
      pauseGame();
    } else if (mode === "paused") {
      event.preventDefault();
      resumeGame();
    }
    return;
  }

  if (mode !== "playing") {
    if (mode === "fact" || mode === "final") {
      trapDialogFocus(event, mode === "fact" ? factOverlay : finalOverlay);
    }
    return;
  }

  if (["arrowleft", "arrowright", "a", "d", " ", "arrowup", "w"].includes(key)) {
    event.preventDefault();
  }
  if (key === "arrowleft" || key === "a") {
    pressed.add("left");
  } else if (key === "arrowright" || key === "d") {
    pressed.add("right");
  } else if (key === " " || key === "arrowup" || key === "w") {
    if (!event.repeat) {
      setJumpBuffer();
    }
  }
}

function handleKeyUp(event) {
  const key = event.key.toLowerCase();
  if (key === "arrowleft" || key === "a") {
    pressed.delete("left");
  } else if (key === "arrowright" || key === "d") {
    pressed.delete("right");
  }
}

function trapDialogFocus(event, dialog) {
  if (event.key !== "Tab") {
    return;
  }
  const focusable = [...dialog.querySelectorAll("button:not([disabled]), a[href]")];
  if (focusable.length === 0) {
    event.preventDefault();
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function releaseTouchControl(pointerId) {
  const control = heldTouchControls.get(pointerId);
  if (!control) {
    return;
  }
  heldTouchControls.delete(pointerId);
  if (control !== "jump" && ![...heldTouchControls.values()].includes(control)) {
    pressed.delete(control);
    const button = [...touchButtons].find((item) => item.dataset.control === control);
    button?.classList.remove("is-pressed");
  }
}

playButton.addEventListener("click", beginGame);
playAgainButton.addEventListener("click", beginGame);
startMuteButton.addEventListener("click", toggleMute);
gameMuteButton.addEventListener("click", toggleMute);
pauseButton.addEventListener("click", () => {
  if (mode === "playing") {
    pauseGame();
  } else if (mode === "paused") {
    resumeGame();
  }
});
resumeButton.addEventListener("click", resumeGame);
continueButton.addEventListener("click", continueAfterFact);

document.addEventListener("keydown", handleKeyDown);
document.addEventListener("keyup", handleKeyUp);
window.addEventListener("blur", clearInput);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && mode === "playing") {
    pauseGame(false);
  }
  lastFrameTime = 0;
  accumulator = 0;
});

for (const button of touchButtons) {
  button.addEventListener("pointerdown", (event) => {
    if (mode !== "playing") {
      return;
    }
    event.preventDefault();
    const control = button.dataset.control;
    heldTouchControls.set(event.pointerId, control);
    button.classList.add("is-pressed");
    if (control === "jump") {
      setJumpBuffer();
    } else {
      pressed.add(control);
    }
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener("pointerup", (event) => releaseTouchControl(event.pointerId));
  button.addEventListener("pointercancel", (event) => releaseTouchControl(event.pointerId));
  button.addEventListener("lostpointercapture", (event) => releaseTouchControl(event.pointerId));
}

if ("ResizeObserver" in window) {
  const canvasObserver = new ResizeObserver(resizeCanvas);
  canvasObserver.observe(gameStage);
} else {
  window.addEventListener("resize", resizeCanvas);
}

if (!animationFrameId) {
  setupStage(0);
}
