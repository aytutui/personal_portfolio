import { GAME_FACTS, FINAL_FACT, FINAL_FUN_FACTS } from "./game-facts.js";
import { LEVELS, getLevelForMode } from "./game-levels.js";

const VIEW_WIDTH = 960;
const FIXED_STEP = 1 / 120;
const GRAVITY = 1_650;
const JUMP_SPEED = 760;
const MOVE_SPEED = 290;
const DASH_SPEED = 640;
const DASH_DURATION_MS = 170;
const DASH_COOLDOWN_MS = 850;
const COYOTE_MS = 110;
const JUMP_BUFFER_MS = 125;
const PLAYER_WIDTH = 34;
const PLAYER_HEIGHT = 42;
const MAX_PARTICLES = 140;
const MAX_GHOST_SAMPLES = 6_000;
const COMBO_WINDOW_MS = 2_500;
const ACCESSORY_COSTS = { headphones: 5, glasses: 10 };
const STORAGE_KEYS = {
  bestTime: "ayanObbyBestTime",
  muted: "ayanObbyMuted",
  wallet: "ayanObbyWallet",
  accessories: "ayanObbyAccessories",
  equipped: "ayanObbyEquipped",
  goldenNotes: "ayanObbyGoldenNotes",
  chill: "ayanObbyChillMode",
  ghost: "ayanObbyBestGhost",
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
let context = canvas.getContext("2d");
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
const goldNoteLabel = document.querySelector("#gold-note-label");
const bestTimeStart = document.querySelector("#best-time-start");
const factCopy = document.querySelector("#fact-copy");
const finalFact = document.querySelector("#final-fact");
const funFactsGrid = document.querySelector("#fun-facts-grid");
const funFactsCounter = document.querySelector("#fun-facts-counter");
const revealAllFunFactsButton = document.querySelector("#reveal-all-fun-facts");
const finalTime = document.querySelector("#final-time");
const finalRespawns = document.querySelector("#final-respawns");
const visitorCount = document.querySelector("#visitor-count");
const finalConfetti = document.querySelector("#final-confetti");
const gameStatus = document.querySelector("#game-status");
const touchButtons = document.querySelectorAll("[data-control]");
const accessoryButtons = document.querySelectorAll("[data-accessory]");
const avatarPreview = document.querySelector("#avatar-preview");
const avatarPreviewContext = avatarPreview.getContext("2d");
const walletCount = document.querySelector("#wallet-count");
const chillToggle = document.querySelector("#chill-toggle");
const medalLine = document.querySelector("#medal-line");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let storageWarningShown = false;
let mode = "start";
let stageIndex = 0;
let level = null;
let runtimePlatforms = [];
let runtimeHazards = [];
let runtimeCoins = [];
let runtimeSwitches = [];
let runtimeGoldenNote = null;
let runtimeWindZones = [];
let runtimeBonusCoins = [];
let particles = [];
let floatingTexts = [];
let runSamples = [];
let bestGhost = readStoredJSON(STORAGE_KEYS.ghost, []);
let checkpointPlatformId = null;
let activePlatformGroup = "if";
let pianoPatternIndex = 0;
let pianoBonusShown = false;
let bossGateNotified = false;
let goldenNotes = new Set(readStoredJSON(STORAGE_KEYS.goldenNotes, []));
let ownedAccessories = new Set(readStoredJSON(STORAGE_KEYS.accessories, ["none"]));
let equippedAccessory = readPreference(STORAGE_KEYS.equipped) || "none";
let walletCoins = Math.max(0, Number(readPreference(STORAGE_KEYS.wallet)) || 0);
let chillMode = readPreference(STORAGE_KEYS.chill) === "true";
let runCoins = 0;
let comboCount = 0;
let lastCoinAt = -Infinity;
let ghostSampleElapsed = 0;
let screenShake = 0;
let avatarClock = 0;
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
let currentHudNotes = -1;
let muted = readPreference(STORAGE_KEYS.muted) === "true";
let audioContext = null;
let lastLandedPlatform = null;
const pressed = new Set();
const heldTouchControls = new Map();
let bestTime = readBestTime();
let funFactButtons = [];

if (gameStatus && bestTimeStart && gameMuteButton && startMuteButton) {
  finalFact.textContent = FINAL_FACT;
  updateMuteButtons();
  updateBestTimeLabels();
  chillToggle.checked = chillMode;
  updateCustomizer();
}
createFunFactCards();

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

function readStoredJSON(key, fallback) {
  const serialized = readPreference(key);
  if (!serialized) {
    return fallback;
  }
  try {
    const value = JSON.parse(serialized);
    return Array.isArray(value) ? value : fallback;
  } catch {
    showStatus(`Saved game data for ${key} could not be read.`);
    return fallback;
  }
}

function savePreference(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    showStorageWarning();
  }
}

function saveSet(key, values) {
  savePreference(key, JSON.stringify([...values]));
}

function updateCustomizer() {
  walletCount.textContent = String(walletCoins);
  chillToggle.checked = chillMode;
  for (const button of accessoryButtons) {
    const accessory = button.dataset.accessory;
    const equipped = equippedAccessory === accessory;
    const owned = ownedAccessories.has(accessory)
      || (accessory === "crown" && goldenNotes.size >= LEVELS.length);
    if (accessory === "crown" && owned) {
      ownedAccessories.add("crown");
      saveSet(STORAGE_KEYS.accessories, ownedAccessories);
    }

    button.setAttribute("aria-pressed", String(equipped));
    if (equipped) {
      button.textContent = `${accessoryLabel(accessory)} · equipped`;
      button.disabled = false;
    } else if (owned) {
      button.textContent = accessoryLabel(accessory);
      button.disabled = false;
    } else if (accessory === "crown") {
      button.textContent = `Tiny crown · ${goldenNotes.size} / ${LEVELS.length} golden notes`;
      button.disabled = true;
    } else {
      const cost = ACCESSORY_COSTS[accessory];
      button.textContent = `${accessoryLabel(accessory)} · ${cost} coins`;
      button.disabled = walletCoins < cost;
    }
  }
  drawAvatarPreview();
}

function accessoryLabel(accessory) {
  return {
    none: "None",
    headphones: "Headphones",
    glasses: "Code glasses",
    crown: "Tiny crown",
  }[accessory] ?? "None";
}

function equipOrBuyAccessory(accessory) {
  if (accessory === "crown" && goldenNotes.size < LEVELS.length) {
    showStatus("Collect all four golden notes to unlock the crown.");
    return;
  }
  if (!ownedAccessories.has(accessory)) {
    const cost = ACCESSORY_COSTS[accessory];
    if (!cost || walletCoins < cost) {
      showStatus(`Collect more coins to unlock ${accessoryLabel(accessory).toLowerCase()}.`);
      return;
    }
    walletCoins -= cost;
    ownedAccessories.add(accessory);
    savePreference(STORAGE_KEYS.wallet, String(walletCoins));
    saveSet(STORAGE_KEYS.accessories, ownedAccessories);
  }
  equippedAccessory = accessory;
  savePreference(STORAGE_KEYS.equipped, equippedAccessory);
  updateCustomizer();
  showStatus(`${accessoryLabel(accessory)} equipped.`);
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

function playTone(frequency, duration = 0.12, waveform = "sine", volume = 0.09) {
  if (muted || !audioContext || audioContext.state !== "running") {
    return;
  }
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const now = audioContext.currentTime;
  oscillator.type = waveform;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.addEventListener("ended", () => {
    oscillator.disconnect();
    gain.disconnect();
  }, { once: true });
  oscillator.start(now);
  oscillator.stop(now + duration + 0.02);
}

function playEffect(effect) {
  const notes = {
    jump: [440, 0.09, "triangle"],
    dash: [330, 0.13, "sawtooth"],
    coin: [660, 0.11, "sine"],
    stomp: [180, 0.12, "triangle"],
    checkpoint: [523.25, 0.25, "sine"],
  };
  const [frequency, duration, waveform] = notes[effect] ?? notes.jump;
  playTone(frequency, duration, waveform, effect === "dash" ? 0.045 : 0.08);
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
  level = getLevelForMode(stageIndex, chillMode);
  stageTime = 0;
  runtimePlatforms = level.platforms.map((platform, index) => ({
    ...platform,
    index,
    baseX: platform.x,
    baseY: platform.y,
    previousX: platform.x,
    visible: !platform.group || platform.group === (level.initialGroup ?? "if"),
  }));
  runtimeHazards = level.hazards.map((hazard) => ({ ...hazard }));
  runtimeCoins = level.coins.map((coin) => ({ ...coin, collected: false }));
  runtimeSwitches = (level.switches ?? []).map((item) => ({ ...item, activated: false }));
  runtimeGoldenNote = level.goldenNote ? { ...level.goldenNote, collected: goldenNotes.has(level.id) } : null;
  runtimeWindZones = level.windZones ?? [];
  runtimeBonusCoins = [];
  activePlatformGroup = level.initialGroup ?? "if";
  checkpointPlatformId = level.spawn.platformId;
  pianoPatternIndex = 0;
  pianoBonusShown = false;
  bossGateNotified = false;
  particles = [];
  floatingTexts = [];
  comboCount = 0;
  lastCoinAt = -Infinity;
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
    state: "idle",
    stateTime: 0,
    faceDirection: 1,
    dashSeconds: 0,
    dashCooldownSeconds: 0,
    stompLockSeconds: 0,
    landingSeconds: 0,
    runDustSeconds: 0,
    blinkSeconds: 1.8,
    eyeClosed: false,
    previousBottom: level.spawn.y + PLAYER_HEIGHT,
    previousVy: 0,
    squashX: 1,
    squashY: 1,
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
  resetFunFacts();
  clearInput();
  elapsedTime = 0;
  respawnCount = 0;
  points = 0;
  runCoins = 0;
  runSamples = [];
  ghostSampleElapsed = 0;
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
  coinLabel.textContent = String(runCoins);
  const noteCount = goldenNotes.size;
  if (force || currentHudNotes !== noteCount) {
    goldNoteLabel.textContent = `${noteCount} / ${LEVELS.length}`;
    currentHudNotes = noteCount;
  }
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
      bestGhost = runSamples.slice(-MAX_GHOST_SAMPLES);
      window.localStorage.setItem(STORAGE_KEYS.ghost, JSON.stringify(bestGhost));
    } catch {
      showStorageWarning();
    }
  }
  medalLine.textContent = `Medal: ${getMedal(elapsedTime)}`;
  createFinalConfetti();
  playVisitorCounter();
  document.querySelector("#play-again-button").focus({ preventScroll: true });
  showStatus("You finished all four stages.");
}

function getMedal(seconds) {
  if (seconds <= 300) {
    return "Gold";
  }
  if (seconds <= 480) {
    return "Silver";
  }
  return "Bronze";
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

function createFunFactIcon() {
  const namespace = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(namespace, "svg");
  svg.setAttribute("viewBox", "0 0 40 40");
  svg.setAttribute("fill", "none");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");

  const cube = document.createElementNS(namespace, "path");
  cube.setAttribute("d", "m20 3 15 8.5v17L20 37 5 28.5v-17L20 3Z");
  cube.setAttribute("stroke", "currentColor");
  cube.setAttribute("stroke-linejoin", "round");
  cube.setAttribute("stroke-width", "1.8");

  const seams = document.createElementNS(namespace, "path");
  seams.setAttribute("d", "m5.5 11.8 14.5 8.5 14.5-8.5M20 20.5V37");
  seams.setAttribute("stroke", "currentColor");
  seams.setAttribute("stroke-linecap", "round");
  seams.setAttribute("stroke-linejoin", "round");
  seams.setAttribute("stroke-width", "1.5");
  svg.append(cube, seams);
  return svg;
}

function createFunFactCards() {
  funFactsGrid.replaceChildren();
  funFactButtons = FINAL_FUN_FACTS.map((fact, index) => {
    const number = index + 1;
    const copyId = `fun-fact-copy-${number}`;
    const button = document.createElement("button");
    button.className = "fun-fact-card";
    button.type = "button";
    button.dataset.funFactIndex = String(index);
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", copyId);
    button.setAttribute("aria-label", `Reveal fun fact ${number}`);

    const inner = document.createElement("span");
    inner.className = "fun-fact-card-inner";

    const front = document.createElement("span");
    front.className = "fun-fact-face fun-fact-front";
    front.setAttribute("aria-hidden", "true");
    front.append(createFunFactIcon());
    const question = document.createElement("span");
    question.className = "fun-fact-question";
    question.textContent = "?";
    front.append(question);
    const hint = document.createElement("span");
    hint.className = "fun-fact-hint";
    hint.textContent = `Fun fact ${number}`;
    front.append(hint);

    const back = document.createElement("span");
    back.className = "fun-fact-face fun-fact-back";
    back.id = copyId;
    back.setAttribute("aria-hidden", "true");
    back.hidden = true;
    const revealedCopy = document.createElement("span");
    revealedCopy.className = "fun-fact-revealed-copy";
    revealedCopy.textContent = fact;
    back.append(revealedCopy);

    inner.append(front, back);
    button.append(inner);
    button.addEventListener("click", () => {
      setFunFactRevealed(button, button.getAttribute("aria-expanded") !== "true");
    });
    funFactsGrid.append(button);
    return button;
  });
  updateFunFactCounter();
}

function setFunFactRevealed(button, revealed, updateCounter = true) {
  const index = Number(button.dataset.funFactIndex);
  const number = index + 1;
  const back = button.querySelector(".fun-fact-back");
  button.classList.toggle("is-revealed", revealed);
  button.setAttribute("aria-expanded", String(revealed));
  button.setAttribute("aria-label", `${revealed ? "Hide" : "Reveal"} fun fact ${number}`);
  back.hidden = !revealed;
  back.setAttribute("aria-hidden", String(!revealed));
  if (revealed) {
    button.setAttribute("aria-describedby", back.id);
  } else {
    button.removeAttribute("aria-describedby");
  }
  if (updateCounter) {
    updateFunFactCounter();
  }
}

function updateFunFactCounter() {
  const revealedCount = funFactButtons.filter(
    (button) => button.getAttribute("aria-expanded") === "true",
  ).length;
  funFactsCounter.textContent = `${revealedCount} / ${FINAL_FUN_FACTS.length} revealed`;
  const allRevealed = revealedCount === FINAL_FUN_FACTS.length;
  revealAllFunFactsButton.textContent = allRevealed ? "Hide all" : "Reveal all";
  revealAllFunFactsButton.setAttribute("aria-pressed", String(allRevealed));
}

function resetFunFacts() {
  for (const button of funFactButtons) {
    setFunFactRevealed(button, false, false);
  }
  updateFunFactCounter();
}

function toggleAllFunFacts() {
  const shouldReveal = funFactButtons.some(
    (button) => button.getAttribute("aria-expanded") !== "true",
  );
  for (const button of funFactButtons) {
    setFunFactRevealed(button, shouldReveal, false);
  }
  updateFunFactCounter();
}

function completeStage() {
  showFact();
}

function respawn() {
  const checkpoint = runtimePlatforms.find((platform) => platform.id === checkpointPlatformId)
    ?? runtimePlatforms.find((platform) => platform.id === level.spawn.platformId);
  player.x = checkpoint ? checkpoint.x + 30 : level.spawn.x;
  player.y = checkpoint ? checkpoint.y - PLAYER_HEIGHT : level.spawn.y;
  player.vx = 0;
  player.vy = 0;
  player.grounded = true;
  player.platformId = checkpoint?.id ?? level.spawn.platformId;
  player.jumpCount = 0;
  player.coyoteSeconds = 0;
  player.jumpBufferSeconds = 0;
  player.stompLockSeconds = 0;
  player.respawnFade = 0;
  player.state = "respawn";
  player.stateTime = 0;
  respawnCount += 1;
  createBurst(player.x + player.width / 2, player.y + player.height / 2, COLORS.paleBlue, 10);
  playEffect("checkpoint");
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
  }

  for (const hazard of runtimeHazards) {
    if (hazard.defeated) {
      hazard.defeatSeconds = Math.max(0, (hazard.defeatSeconds ?? 0) - deltaSeconds);
      continue;
    }
    const hazardSpeed = hazard.speed * (chillMode ? 0.62 : 1);
    hazard.currentX = hazard.x + Math.sin(stageTime * hazardSpeed + hazard.phase) * hazard.patrol;
    hazard.bob = Math.sin(stageTime * 5 + hazard.phase) * 2;
  }

  for (const platform of runtimePlatforms) {
    platform.visible = !platform.group || platform.group === activePlatformGroup;
    if (platform.disappears) {
      const { period, visibleFor, phase } = platform.disappears;
      const cyclePosition = ((stageTime + phase) % period + period) % period;
      platform.visible = platform.visible && cyclePosition < visibleFor;
    }
  }

  if (player.grounded && player.platformId) {
    const ridingPlatform = runtimePlatforms.find((platform) => platform.id === player.platformId);
    if (ridingPlatform && ridingPlatform.visible) {
      player.x += ridingPlatform.x - ridingPlatform.previousX;
    }
  }

  for (const item of runtimeSwitches) {
    if (
      !item.activated
      && player.x + player.width > item.x - 72
      && player.x < item.x + 72
      && player.y + player.height > item.y - 72
      && player.y < item.y + 72
    ) {
      item.activated = true;
      activePlatformGroup = item.nextGroup;
      updateStageObjectsVisibility();
      const checkpoint = runtimePlatforms.find((platform) => platform.id === item.platformId);
      if (checkpoint) {
        registerCheckpoint(checkpoint);
      }
      createBurst(item.x, item.y, COLORS.blue, 12);
      playEffect("checkpoint");
      showStatus(`Switched to ${activePlatformGroup === "if" ? "if" : "else"} platforms.`);
    }
  }

  for (const coin of [...runtimeCoins, ...runtimeBonusCoins]) {
    if (coin.collected) {
      continue;
    }
    const centerX = player.x + player.width / 2;
    const centerY = player.y + player.height / 2;
    const dx = centerX - coin.x;
    const dy = centerY - (coin.y + Math.sin(stageTime * 3 + coin.x) * 4);
    if (dx * dx + dy * dy < (coin.radius + 22) ** 2) {
      coin.collected = true;
      const now = elapsedTime * 1000;
      comboCount = now - lastCoinAt <= COMBO_WINDOW_MS ? Math.min(comboCount + 1, 5) : 1;
      lastCoinAt = now;
      const reward = 100 * comboCount;
      points += reward;
      runCoins += 1;
      walletCoins += 1;
      savePreference(STORAGE_KEYS.wallet, String(walletCoins));
      createBurst(coin.x, coin.y, COLORS.gold, 9);
      floatingTexts.push({ x: coin.x, y: coin.y - 10, text: `+${reward}`, life: 0.9, maxLife: 0.9 });
      playEffect("coin");
      updateCustomizer();
      updateHud();
      showStatus(`Coin collected. ${comboCount}x combo, ${reward} points.`);
    }
  }

  if (runtimeGoldenNote && !runtimeGoldenNote.collected) {
    const dx = player.x + player.width / 2 - runtimeGoldenNote.x;
    const dy = player.y + player.height / 2 - runtimeGoldenNote.y;
    if (dx * dx + dy * dy < 35 * 35) {
      runtimeGoldenNote.collected = true;
      goldenNotes.add(level.id);
      saveSet(STORAGE_KEYS.goldenNotes, goldenNotes);
      createBurst(runtimeGoldenNote.x, runtimeGoldenNote.y, COLORS.gold, 18);
      playEffect("coin");
      updateCustomizer();
      updateHud(true);
      showStatus(`Golden note collected. ${goldenNotes.size} of ${LEVELS.length}.`);
    }
  }

  updateEffects(deltaSeconds);
  recordGhostSample(deltaSeconds);
}

function updateStageObjectsVisibility() {
  for (const platform of runtimePlatforms) {
    platform.visible = !platform.group || platform.group === activePlatformGroup;
  }
}

function createBurst(x, y, color, count) {
  if (reducedMotion.matches) {
    return;
  }
  for (let index = 0; index < count && particles.length < MAX_PARTICLES; index += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 35 + Math.random() * 105;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 35,
      life: 0.45 + Math.random() * 0.35,
      maxLife: 0.8,
      color,
      size: 2 + Math.random() * 4,
      kind: "square",
    });
  }
}

function createDust(x, y, count = 4) {
  if (reducedMotion.matches) {
    return;
  }
  for (let index = 0; index < count && particles.length < MAX_PARTICLES; index += 1) {
    particles.push({
      x: x + (Math.random() - 0.5) * 20,
      y,
      vx: (Math.random() - 0.5) * 45,
      vy: -15 - Math.random() * 30,
      life: 0.25,
      maxLife: 0.25,
      color: "#b9b7b0",
      size: 3 + Math.random() * 3,
      kind: "dust",
    });
  }
}

function updateEffects(deltaSeconds) {
  for (let index = particles.length - 1; index >= 0; index -= 1) {
    const particle = particles[index];
    particle.life -= deltaSeconds;
    particle.x += particle.vx * deltaSeconds;
    particle.y += particle.vy * deltaSeconds;
    particle.vy += 100 * deltaSeconds;
    if (particle.life <= 0) {
      particles.splice(index, 1);
    }
  }
  for (let index = floatingTexts.length - 1; index >= 0; index -= 1) {
    const text = floatingTexts[index];
    text.life -= deltaSeconds;
    text.y -= 24 * deltaSeconds;
    if (text.life <= 0) {
      floatingTexts.splice(index, 1);
    }
  }
}

function recordGhostSample(deltaSeconds) {
  ghostSampleElapsed += deltaSeconds;
  if (ghostSampleElapsed < 0.1 || runSamples.length >= MAX_GHOST_SAMPLES) {
    return;
  }
  ghostSampleElapsed = 0;
  runSamples.push({
    t: Math.round(elapsedTime * 10) / 10,
    s: stageIndex,
    x: Math.round(player.x),
    y: Math.round(player.y),
    f: player.faceDirection,
  });
}

function updatePlayer(deltaSeconds) {
  const wasGrounded = player.grounded;
  player.previousBottom = player.y + player.height;
  player.previousVy = player.vy;
  player.stateTime += deltaSeconds;
  player.blinkSeconds -= deltaSeconds;
  if (player.blinkSeconds <= 0) {
    player.eyeClosed = true;
    if (player.blinkSeconds <= -0.12) {
      player.eyeClosed = false;
      player.blinkSeconds = 1.6 + Math.random() * 2.2;
    }
  }
  player.dashCooldownSeconds = Math.max(0, player.dashCooldownSeconds - deltaSeconds);
  player.stompLockSeconds = Math.max(0, player.stompLockSeconds - deltaSeconds);
  if (wasGrounded) {
    player.coyoteSeconds = (COYOTE_MS * (chillMode ? 1.5 : 1)) / 1000;
  } else {
    player.coyoteSeconds = Math.max(0, player.coyoteSeconds - deltaSeconds);
  }
  player.jumpBufferSeconds = Math.max(0, player.jumpBufferSeconds - deltaSeconds);

  const direction = Number(pressed.has("right")) - Number(pressed.has("left"));
  if (player.stompLockSeconds > 0) {
    player.vx = 0;
  } else if (direction !== 0) {
    player.faceDirection = direction;
    if (player.dashSeconds <= 0) {
      player.vx = direction * MOVE_SPEED;
    }
  } else {
    if (player.dashSeconds <= 0) {
      player.vx *= Math.exp(-9 * deltaSeconds);
    }
    if (Math.abs(player.vx) < 3 && player.dashSeconds <= 0) {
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
    player.squashX = 0.82;
    player.squashY = 1.18;
    player.state = player.jumpCount > 1 ? "double-jump" : "jump";
    player.stateTime = 0;
    playEffect("jump");
    createDust(player.x + player.width / 2, player.y + player.height);
  }

  if (player.dashSeconds > 0) {
    player.dashSeconds = Math.max(0, player.dashSeconds - deltaSeconds);
    player.vx = player.faceDirection * DASH_SPEED;
    player.vy *= 0.2;
    if (player.dashSeconds === 0) {
      player.vx = player.faceDirection * MOVE_SPEED;
    }
    if (!reducedMotion.matches && Math.random() < 0.7 && particles.length < MAX_PARTICLES) {
      particles.push({
        x: player.x + player.width / 2,
        y: player.y + player.height / 2,
        vx: -player.faceDirection * (20 + Math.random() * 35),
        vy: (Math.random() - 0.5) * 28,
        life: 0.16,
        maxLife: 0.16,
        color: COLORS.paleBlue,
        size: 5,
        kind: "trail",
      });
    }
  } else {
    player.vy += GRAVITY * deltaSeconds;
  }

  for (const zone of runtimeWindZones) {
    if (player.x + player.width > zone.x && player.x < zone.x + zone.w
      && player.y + player.height > zone.y && player.y < zone.y + zone.h) {
      player.vy += zone.force * deltaSeconds;
    }
  }

  player.x += player.vx * deltaSeconds;
  player.x = clamp(player.x, 0, level.width - player.width);
  player.y += player.vy * deltaSeconds;
  player.grounded = false;
  player.platformId = null;

  if (player.vy >= 0) {
    let landing = null;
    const currentBottom = player.y + player.height;
    for (const platform of runtimePlatforms) {
      if (!platform.visible || player.previousBottom > platform.y + 2 || currentBottom < platform.y) {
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
      player.coyoteSeconds = (COYOTE_MS * (chillMode ? 1.5 : 1)) / 1000;
      if (landing.kind === "piano" && lastLandedPlatform !== landing.id) {
        playPianoNote(landing.id);
        trackPianoPattern(landing.id);
      }
      if (!wasGrounded && player.previousVy > 100) {
        player.landingSeconds = 0.18;
        player.squashX = 1.2;
        player.squashY = 0.78;
        createDust(player.x + player.width / 2, player.y + player.height, 7);
        screenShake = reducedMotion.matches ? 0 : 2;
      }
      registerCheckpoint(landing);
      lastLandedPlatform = landing.id;
    }
  }

  player.landingSeconds = Math.max(0, player.landingSeconds - deltaSeconds);
  player.squashX += (1 - player.squashX) * Math.min(1, deltaSeconds * 11);
  player.squashY += (1 - player.squashY) * Math.min(1, deltaSeconds * 11);
  if (player.grounded && Math.abs(player.vx) > 40) {
    player.runDustSeconds -= deltaSeconds;
    if (player.runDustSeconds <= 0) {
      createDust(player.x + player.width / 2, player.y + player.height, 2);
      player.runDustSeconds = 0.16;
    }
  }
  updateAvatarState();
  player.respawnFade = Math.min(1, player.respawnFade + deltaSeconds * 3.2);
}

function trackPianoPattern(platformId) {
  const pattern = level.bonusPattern;
  if (!pattern || pianoBonusShown) {
    return;
  }
  if (pattern[pianoPatternIndex] === platformId) {
    pianoPatternIndex += 1;
    if (pianoPatternIndex === pattern.length) {
      pianoBonusShown = true;
      runtimeBonusCoins = level.bonusCoins.map((coin) => ({ ...coin, collected: false }));
      showStatus("The piano pattern is complete. A hidden coin row appeared.");
      createBurst(player.x + player.width / 2, player.y, COLORS.gold, 24);
    }
  } else if (pattern.includes(platformId)) {
    pianoPatternIndex = pattern[0] === platformId ? 1 : 0;
  }
}

function registerCheckpoint(platform) {
  const marked = (level.checkpoints ?? []).includes(platform.id);
  const chillCheckpoint = chillMode && platform.index > 0 && platform.index % 6 === 0;
  if (!marked && !chillCheckpoint) {
    return;
  }
  if (checkpointPlatformId === platform.id) {
    return;
  }
  checkpointPlatformId = platform.id;
  createBurst(platform.x + 14, platform.y - 20, COLORS.green, 12);
  playEffect("checkpoint");
  showStatus("Checkpoint saved.");
}

function updateAvatarState() {
  if (player.dashSeconds > 0) {
    player.state = "dash";
  } else if (player.landingSeconds > 0) {
    player.state = "land";
  } else if (!player.grounded) {
    player.state = player.vy < -100
      ? (player.jumpCount > 1 ? "double-jump" : "jump")
      : (player.vy > 150 ? "fall" : player.state);
  } else if (Math.abs(player.vx) > 45) {
    player.state = "run";
  } else if (player.state === "respawn" && player.stateTime < 0.35) {
    return;
  } else {
    player.state = "idle";
  }
}

function startDash() {
  if (mode !== "playing" || !player || player.dashCooldownSeconds > 0) {
    return;
  }
  player.dashSeconds = DASH_DURATION_MS / 1000;
  player.dashCooldownSeconds = DASH_COOLDOWN_MS / 1000;
  player.vx = player.faceDirection * DASH_SPEED;
  player.vy = 0;
  player.state = "dash";
  player.stateTime = 0;
  createBurst(player.x + player.width / 2, player.y + player.height / 2, COLORS.paleBlue, 7);
  playEffect("dash");
}

function intersectsPlayer(x, y, width, height) {
  return player.x < x + width
    && player.x + player.width > x
    && player.y < y + height
    && player.y + player.height > y;
}

function testHazards() {
  for (const hazard of runtimeHazards) {
    if (hazard.defeated) {
      continue;
    }
    if (hazard.isBoss && stageTime < (hazard.stompGraceUntil ?? 0)) {
      continue;
    }
    const hazardX = hazard.currentX ?? hazard.x;
    const width = hazard.isBoss ? 68 : 24;
    const height = hazard.isBoss ? 44 : 21;
    const hazardY = hazard.y + (hazard.bob ?? 0);
    if (!intersectsPlayer(hazardX - width / 2, hazardY - height / 2, width, height)) {
      continue;
    }
    const stompAllowance = hazard.isBoss ? height + 8 : 12;
    const stompWindow = (hazard.isBoss ? player.previousVy >= 0 : player.previousVy > 40)
      && player.previousBottom <= hazardY - height / 2 + stompAllowance;
    if (stompWindow) {
      player.y = hazardY - height / 2 - player.height;
      player.vy = -480;
      player.grounded = false;
      player.platformId = null;
      player.jumpCount = 1;
      player.squashX = 1.18;
      player.squashY = 0.8;
      player.state = "jump";
      playEffect("stomp");
      createBurst(hazardX, hazardY, hazard.isBoss ? COLORS.gold : COLORS.green, 11);
      if (hazard.isBoss) {
        hazard.hits += 1;
        hazard.stompGraceUntil = stageTime + 0.28;
        player.stompLockSeconds = hazard.hits >= 3 ? 0 : 0.62;
        player.dashSeconds = 0;
        hazard.defeatSeconds = 0.45;
        screenShake = reducedMotion.matches ? 0 : 4;
        floatingTexts.push({
          x: hazardX,
          y: hazardY - 30,
          text: hazard.hits >= 3 ? "Big Bug defeated!" : `${3 - hazard.hits} hits left`,
          life: 0.9,
          maxLife: 0.9,
        });
        if (hazard.hits >= 3) {
          hazard.defeated = true;
          createBurst(hazardX, hazardY, COLORS.green, 28);
          showStatus("Big Bug defeated. The path is clear.");
        } else {
          showStatus(`Big Bug: ${3 - hazard.hits} stomps left.`);
        }
      } else {
        hazard.defeated = true;
        hazard.defeatSeconds = 0.35;
      }
      return false;
    }

    if (intersectsPlayer(hazardX - width / 2, hazardY - height / 2, width, height)) {
      respawn();
      return true;
    }
  }
  return false;
}

function checkStageGoal() {
  const atGoal = player.grounded
    && player.platformId === level.goalPlatformId
    && player.x + player.width >= level.goalX;
  if (!atGoal) {
    return false;
  }

  const boss = runtimeHazards.find((hazard) => hazard.isBoss);
  if (boss && !boss.defeated) {
    if (!bossGateNotified) {
      showStatus("Stomp Big Bug three times to clear the finish path.");
      bossGateNotified = true;
    }
    return false;
  }

  completeStage();
  return true;
}

function update(deltaSeconds) {
  if (mode !== "playing") {
    return;
  }

  elapsedTime += deltaSeconds;
  stageTime += deltaSeconds;
  avatarClock += deltaSeconds;
  screenShake = Math.max(0, screenShake - deltaSeconds * 14);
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

  const lookAhead = player.faceDirection * (Math.abs(player.vx) > MOVE_SPEED ? 80 : 36);
  const targetCameraX = player.x + player.width / 2 + lookAhead - viewWidth * 0.42;
  const maxCameraX = Math.max(0, level.width - viewWidth);
  cameraX += (clamp(targetCameraX, 0, maxCameraX) - cameraX) * Math.min(1, deltaSeconds * 7);
  const minCameraY = Math.min(0, level.height - viewHeight);
  const maxCameraY = Math.max(0, level.height - viewHeight);
  const targetCameraY = player.y + player.height / 2 - viewHeight * 0.67;
  cameraY += (clamp(targetCameraY, minCameraY, maxCameraY) - cameraY) * Math.min(1, deltaSeconds * 6);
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

  context.save();
  context.globalAlpha = 0.11;
  const parallaxShift = cameraX * 0.22;
  if (level.kind === "piano") {
    context.fillStyle = COLORS.darkBlue;
    context.font = "28px serif";
    for (let index = 0; index < 12; index += 1) {
      const x = ((index * 145 - parallaxShift) % (viewWidth + 160)) - 40;
      context.fillText(["♪", "♫", "♩"][index % 3], x, 90 + (index % 4) * 55);
    }
    context.font = "12px sans-serif";
    context.fillText("Pattern", viewWidth - 128, 38);
    for (let index = 0; index < level.bonusPattern.length; index += 1) {
      context.beginPath();
      context.arc(viewWidth - 118 + index * 20, 58, 5, 0, Math.PI * 2);
      context.fill();
    }
  } else if (level.kind === "code") {
    context.font = "13px monospace";
    for (let index = 0; index < 10; index += 1) {
      const x = ((index * 188 - parallaxShift) % (viewWidth + 200)) - 80;
      context.fillText(["if (ready)", "else {", "return true;", "for (step)"][index % 4], x, 70 + (index % 5) * 48);
    }
  } else if (level.kind === "exam") {
    context.fillStyle = "#bba979";
    context.font = "700 30px sans-serif";
    for (let index = 0; index < 7; index += 1) {
      const x = ((index * 210 - parallaxShift) % (viewWidth + 220)) - 40;
      context.save();
      context.translate(x, 110 + (index % 3) * 90);
      context.rotate(-0.08 + (index % 2) * 0.16);
      context.strokeRect(-42, -28, 84, 56);
      context.font = "700 13px sans-serif";
      context.fillText(index % 2 ? "645.9" : "1400", -27, 4);
      context.restore();
      context.font = "700 30px sans-serif";
    }
  } else {
    context.fillStyle = COLORS.darkBlue;
    const towerX = viewWidth * 0.68 - parallaxShift * 0.1;
    context.fillRect(towerX, viewHeight * 0.12, 105, viewHeight * 0.95);
    for (let row = 0; row < 8; row += 1) {
      context.fillRect(towerX + 16, viewHeight * 0.16 + row * 40, 16, 20);
      context.fillRect(towerX + 49, viewHeight * 0.16 + row * 40, 16, 20);
      context.fillRect(towerX + 82, viewHeight * 0.16 + row * 40, 12, 20);
    }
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

function drawWindZones() {
  for (const zone of runtimeWindZones) {
    const visibleLeft = Math.max(zone.x, cameraX);
    const visibleRight = Math.min(zone.x + zone.w, cameraX + viewWidth);
    if (visibleRight <= visibleLeft) {
      continue;
    }
    context.save();
    context.strokeStyle = "rgb(95 115 168 / 34%)";
    context.lineWidth = 2;
    for (let index = 0; index < 7; index += 1) {
      const x = visibleLeft + ((stageTime * 52 + index * 53) % Math.max(1, visibleRight - visibleLeft));
      const y = zone.y + ((stageTime * 76 + index * 71) % zone.h);
      context.beginPath();
      context.moveTo(x, y + 15);
      context.bezierCurveTo(x + 8, y + 5, x - 5, y - 5, x + 3, y - 15);
      context.stroke();
    }
    context.restore();
  }
}

function drawSwitches() {
  for (const item of runtimeSwitches) {
    context.save();
    context.fillStyle = item.activated ? COLORS.green : COLORS.white;
    context.strokeStyle = item.activated ? COLORS.green : COLORS.darkBlue;
    context.lineWidth = 2;
    roundedRectPath(context, item.x - 22, item.y - 13, 44, 26, 7);
    context.fill();
    context.stroke();
    context.fillStyle = item.activated ? COLORS.white : COLORS.darkBlue;
    context.font = "700 12px monospace";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(item.activated ? "✓" : item.label, item.x, item.y);
    context.restore();
  }
}

function drawGoldenNote() {
  if (!runtimeGoldenNote || runtimeGoldenNote.collected) {
    return;
  }
  const y = runtimeGoldenNote.y + Math.sin(stageTime * 3.2) * 5;
  context.save();
  context.fillStyle = "rgb(216 168 78 / 20%)";
  context.beginPath();
  context.arc(runtimeGoldenNote.x, y, 22, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = COLORS.gold;
  context.font = "700 30px serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("♪", runtimeGoldenNote.x, y);
  context.restore();
}

function drawParticles() {
  for (const particle of particles) {
    context.save();
    context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    context.fillStyle = particle.color;
    if (particle.kind === "dust") {
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size * (1.4 - particle.life / particle.maxLife), 0, Math.PI * 2);
      context.fill();
    } else {
      context.translate(particle.x, particle.y);
      context.rotate(avatarClock * 3);
      context.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size);
    }
    context.restore();
  }
}

function drawFloatingTexts() {
  context.save();
  context.font = "700 15px sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  for (const item of floatingTexts) {
    context.globalAlpha = Math.max(0, item.life / item.maxLife);
    context.fillStyle = COLORS.darkBlue;
    context.fillText(item.text, item.x, item.y);
  }
  context.restore();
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
  context.lineTo(x + 31, poleTop + 10 + Math.sin(avatarClock * 3) * 2);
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
  if (hazard.defeated) {
    context.globalAlpha = Math.max(0, hazard.defeatSeconds / 0.45);
    context.translate(x, y - (1 - hazard.defeatSeconds / 0.45) * 22);
    context.rotate((1 - hazard.defeatSeconds / 0.45) * 0.5);
    context.fillStyle = COLORS.green;
    context.beginPath();
    context.ellipse(0, 0, hazard.isBoss ? 22 : 11, hazard.isBoss ? 14 : 7, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
    return;
  }
  context.translate(x, y);
  if (hazard.isBoss) {
    context.fillStyle = "#526448";
    context.beginPath();
    context.ellipse(0, 0, 25, 16, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#3e4a39";
    context.beginPath();
    context.arc(20, -5, 9, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = COLORS.ink;
    context.lineWidth = 2;
    for (const side of [-1, 1]) {
      for (let leg = 0; leg < 3; leg += 1) {
        context.beginPath();
        context.moveTo(-12 + leg * 9, side * 8);
        context.lineTo(-16 + leg * 10, side * 18);
        context.stroke();
      }
    }
    context.fillStyle = COLORS.ink;
    context.beginPath();
    context.arc(23, -7, 1.8, 0, Math.PI * 2);
    context.fill();
    context.restore();
    const barWidth = 64;
    context.fillStyle = "rgb(48 47 45 / 22%)";
    roundedRectPath(context, x - barWidth / 2, y - 34, barWidth, 7, 3);
    context.fill();
    context.fillStyle = COLORS.green;
    roundedRectPath(context, x - barWidth / 2, y - 34, barWidth * (1 - hazard.hits / 3), 7, 3);
    context.fill();
    context.fillStyle = COLORS.ink;
    context.font = "700 10px sans-serif";
    context.textAlign = "center";
    context.fillText(`BIG BUG · ${3 - hazard.hits}/3`, x, y - 41);
    return;
  }
  context.translate(-x, -y);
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
  const ghost = Array.isArray(bestGhost)
    ? bestGhost.find((sample) => sample.s === stageIndex && Math.abs(sample.t - elapsedTime) < 0.13)
    : null;
  if (ghost) {
    drawAvatar({
      ...player,
      x: ghost.x,
      y: ghost.y,
      faceDirection: ghost.f,
      state: "idle",
      respawnFade: 0.26,
    }, "none", true);
  }
  drawAvatar(player, equippedAccessory, false);
}

function drawAvatar(avatar, accessory, isGhost) {
  const alpha = isGhost ? 0.28 : (reducedMotion.matches ? 1 : avatar.respawnFade);
  const gait = avatar.state === "run" ? Math.sin(avatarClock * 15) : Math.sin(avatarClock * 3);
  const idleBreath = avatar.state === "idle" && !reducedMotion.matches
    ? Math.sin(avatarClock * 3.2) * 1.3
    : 0;
  const jumpTilt = avatar.state === "jump" || avatar.state === "double-jump" ? -0.07 : 0;
  const dashScale = avatar.state === "dash" ? 1.08 : 1;
  const respawnScale = avatar.state === "respawn" ? 0.7 + Math.min(1, avatar.stateTime / 0.35) * 0.3 : 1;
  const popScale = reducedMotion.matches ? 1 : respawnScale;
  context.save();
  context.globalAlpha = alpha;
  context.fillStyle = isGhost ? "rgb(95 115 168 / 16%)" : "rgb(48 47 45 / 14%)";
  context.beginPath();
  context.ellipse(avatar.x + avatar.width / 2, avatar.y + avatar.height + 4, 19, 5, 0, 0, Math.PI * 2);
  context.fill();

  context.translate(avatar.x + avatar.width / 2, avatar.y + avatar.height + idleBreath);
  context.scale(avatar.faceDirection * dashScale * avatar.squashX * popScale, avatar.squashY * popScale);
  context.rotate(jumpTilt);
  if (avatar.state === "dash" && !reducedMotion.matches) {
    context.globalAlpha *= 0.72;
  }

  const outline = COLORS.ink;
  const skin = "#f0c7a6";
  const hair = "#342d35";
  const footSwing = avatar.state === "run" ? gait * 5 : 0;
  const armSwing = avatar.state === "run" ? gait * 4 : 0;
  const longHairSway = reducedMotion.matches ? 0 : Math.sin(avatarClock * 5) * (avatar.state === "run" ? 3 : 1.7);

  context.lineWidth = 2.4;
  context.strokeStyle = outline;
  context.fillStyle = hair;
  context.beginPath();
  context.moveTo(-17, -52);
  context.quadraticCurveTo(-26, -48, -22 + longHairSway, -24);
  context.lineTo(-19 + longHairSway, -5);
  context.quadraticCurveTo(-11, -7, -9, -28);
  context.lineTo(13, -28);
  context.quadraticCurveTo(16, -9, 21 + longHairSway, -5);
  context.lineTo(23 + longHairSway, -30);
  context.quadraticCurveTo(27, -52, 16, -57);
  context.closePath();
  context.fill();
  context.stroke();

  context.strokeStyle = outline;
  context.fillStyle = "#fffefa";
  roundedRectPath(context, -12, -32, 24, 24, 6);
  context.fill();
  context.stroke();

  context.strokeStyle = outline;
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(-11, -27);
  context.lineTo(-15, -20 + armSwing);
  context.moveTo(11, -27);
  context.lineTo(15, -20 - armSwing);
  context.stroke();
  context.fillStyle = skin;
  context.beginPath();
  context.arc(-15, -19 + armSwing, 3.3, 0, Math.PI * 2);
  context.arc(15, -19 - armSwing, 3.3, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = outline;
  context.lineWidth = 1.5;
  context.stroke();

  context.strokeStyle = outline;
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(-6, -9);
  context.lineTo(-7 - footSwing, -2);
  context.moveTo(6, -9);
  context.lineTo(7 + footSwing, -2);
  context.stroke();
  context.fillStyle = COLORS.blue;
  roundedRectPath(context, -13 - footSwing, -5, 12, 6, 3);
  context.fill();
  context.strokeStyle = outline;
  context.lineWidth = 1.5;
  context.stroke();
  roundedRectPath(context, 1 + footSwing, -5, 12, 6, 3);
  context.fill();
  context.stroke();

  context.fillStyle = skin;
  context.strokeStyle = outline;
  context.lineWidth = 2.4;
  roundedRectPath(context, -21, -64, 42, 40, 15);
  context.fill();
  context.stroke();

  context.fillStyle = hair;
  context.beginPath();
  context.moveTo(-21, -46);
  context.quadraticCurveTo(-24, -66, -8, -68);
  context.quadraticCurveTo(12, -75, 22, -58);
  context.lineTo(16, -47);
  context.quadraticCurveTo(7, -53, 1, -60);
  context.quadraticCurveTo(-8, -50, -21, -46);
  context.closePath();
  context.fill();
  context.stroke();
  context.beginPath();
  context.moveTo(-17, -49);
  context.quadraticCurveTo(-12, -57, -8, -61);
  context.moveTo(15, -50);
  context.quadraticCurveTo(20, -44, 19 + longHairSway, -30);
  context.stroke();

  context.strokeStyle = outline;
  context.lineWidth = 1.7;
  context.fillStyle = outline;
  context.beginPath();
  if (avatar.eyeClosed) {
    context.moveTo(-10, -45);
    context.lineTo(-5, -45);
    context.moveTo(6, -45);
    context.lineTo(11, -45);
    context.stroke();
  } else {
    context.arc(-8, -46, 1.8, 0, Math.PI * 2);
    context.arc(8, -46, 1.8, 0, Math.PI * 2);
    context.fill();
  }
  context.beginPath();
  context.arc(0, -39, 3.6, 0.15, Math.PI - 0.15);
  context.stroke();

  if (accessory === "headphones") {
    context.strokeStyle = COLORS.blue;
    context.lineWidth = 4;
    context.beginPath();
    context.arc(0, -51, 21, Math.PI, Math.PI * 2);
    context.stroke();
    context.fillStyle = COLORS.blue;
    roundedRectPath(context, -24, -50, 7, 13, 3);
    context.fill();
    roundedRectPath(context, 17, -50, 7, 13, 3);
    context.fill();
    context.fillStyle = COLORS.white;
    context.font = "700 9px sans-serif";
    context.textAlign = "center";
    context.fillText("♪", 20.5, -41);
  } else if (accessory === "glasses") {
    context.strokeStyle = COLORS.darkBlue;
    context.lineWidth = 1.5;
    context.strokeRect(-14, -50, 12, 9);
    context.strokeRect(2, -50, 12, 9);
    context.beginPath();
    context.moveTo(-2, -46);
    context.lineTo(2, -46);
    context.stroke();
    context.fillStyle = COLORS.darkBlue;
    context.font = "700 4.5px monospace";
    context.fillText("</>", 0, -44);
  } else if (accessory === "crown") {
    context.fillStyle = COLORS.gold;
    context.strokeStyle = outline;
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(-10, -64);
    context.lineTo(-9, -74);
    context.lineTo(-3, -68);
    context.lineTo(1, -77);
    context.lineTo(5, -68);
    context.lineTo(11, -74);
    context.lineTo(10, -64);
    context.closePath();
    context.fill();
    context.stroke();
  }
  context.restore();
}

function drawAvatarPreview() {
  if (!avatarPreviewContext) {
    return;
  }
  avatarPreviewContext.clearRect(0, 0, avatarPreview.width, avatarPreview.height);
  avatarPreviewContext.fillStyle = COLORS.paleBlue;
  avatarPreviewContext.beginPath();
  avatarPreviewContext.ellipse(90, 112, 52, 26, 0, 0, Math.PI * 2);
  avatarPreviewContext.fill();
  const gameContext = context;
  context = avatarPreviewContext;
  drawAvatar({
    x: 73,
    y: 80,
    width: PLAYER_WIDTH,
    height: PLAYER_HEIGHT,
    faceDirection: 1,
    state: "idle",
    stateTime: 0.5,
    respawnFade: 1,
    squashX: 1,
    squashY: 1,
    eyeClosed: false,
  }, equippedAccessory, false);
  context = gameContext;
}

function render() {
  if (!context || !player || !level) {
    return;
  }

  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  context.clearRect(0, 0, viewWidth, viewHeight);
  drawBackground();
  context.save();
  const shakeX = screenShake > 0 && !reducedMotion.matches ? (Math.random() - 0.5) * screenShake : 0;
  const shakeY = screenShake > 0 && !reducedMotion.matches ? (Math.random() - 0.5) * screenShake : 0;
  context.translate(-cameraX + shakeX, -cameraY + shakeY);

  for (const platform of runtimePlatforms) {
    drawPlatform(platform);
  }
  for (const coin of [...runtimeCoins, ...runtimeBonusCoins]) {
    drawCoin(coin);
  }
  drawWindZones();
  drawSwitches();
  drawGoldenNote();
  drawParticles();
  drawFloatingTexts();
  for (const hazard of runtimeHazards) {
    drawBug(hazard);
  }

  const spawnPlatform = runtimePlatforms.find((platform) => platform.id === level.spawn.platformId);
  if (spawnPlatform) {
    drawFlag(spawnPlatform.x + 12, spawnPlatform.y, checkpointPlatformId === spawnPlatform.id);
  }
  for (const platformId of level.checkpoints ?? []) {
    const checkpoint = runtimePlatforms.find((item) => item.id === platformId);
    if (checkpoint) {
      drawFlag(checkpoint.x + 18, checkpoint.y, checkpointPlatformId === checkpoint.id);
    }
  }
  if (chillMode) {
    for (const platform of runtimePlatforms) {
      if (platform.index > 0 && platform.index % 6 === 0 && !(level.checkpoints ?? []).includes(platform.id)) {
        drawFlag(platform.x + 18, platform.y, checkpointPlatformId === platform.id);
      }
    }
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

  if (["arrowleft", "arrowright", "a", "d", " ", "arrowup", "w", "shift", "k"].includes(key)) {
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
  } else if ((key === "shift" || key === "k") && !event.repeat) {
    startDash();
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
revealAllFunFactsButton.addEventListener("click", toggleAllFunFacts);
for (const button of accessoryButtons) {
  button.addEventListener("click", () => equipOrBuyAccessory(button.dataset.accessory));
}
chillToggle.addEventListener("change", () => {
  chillMode = chillToggle.checked;
  savePreference(STORAGE_KEYS.chill, String(chillMode));
  showStatus(chillMode ? "Chill mode is on." : "Chill mode is off.");
});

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
    } else if (control === "dash") {
      startDash();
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
