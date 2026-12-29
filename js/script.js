const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const GAME_CONFIG = {
  width: 800,
  height: 600,
  gravity: 1400,
  groundY: 455,
};

const LEVELS = [
  {
    level: 1,
    name: "Outer Ridge",
    hazardLevel: "Low",
    timeLimit: 90,
    lavaDamage: 10,
    ventDamage: 8,
    platforms: [
      { x: 0, y: 455, width: 205, height: 145, type: "cliff" },
      { x: 595, y: 455, width: 205, height: 145, type: "cliff" },
      { x: 245, y: 472, width: 88, height: 34, type: "rock" },
      { x: 356, y: 462, width: 92, height: 34, type: "rock" },
      { x: 471, y: 472, width: 88, height: 34, type: "rock" },
    ],
    steamVents: [
      { x: 280, y: 472, width: 20, height: 58, cycle: 4.5, activeDuration: 1.1, phase: 0 },
      { x: 505, y: 472, width: 20, height: 58, cycle: 5.0, activeDuration: 1.1, phase: 2.2 },
    ],
    obstacles: [
      { x: 26, y: 425, width: 32, height: 30 },
      { x: 690, y: 425, width: 36, height: 30 },
    ],
    samples: [
      { x: 162, y: 412, width: 20, height: 26, value: 10, collected: false, phase: 0 },
      { x: 285, y: 440, width: 20, height: 26, value: 15, collected: false, phase: 1.2 },
      { x: 390, y: 426, width: 20, height: 26, value: 20, collected: false, phase: 2.4 },
      { x: 495, y: 444, width: 20, height: 26, value: 15, collected: false, phase: 3.6 },
      { x: 616, y: 410, width: 20, height: 26, value: 25, collected: false, phase: 4.8 },
    ],
  },
  {
    level: 2,
    name: "Shifting Caldera",
    hazardLevel: "High",
    timeLimit: 55,
    lavaDamage: 20,
    ventDamage: 16,
    rockSpawnBase: 1.7,
    rockSpawnMin: 0.45,
    platforms: [
      { x: 0, y: 455, width: 185, height: 145, type: "cliff" },
      { x: 615, y: 455, width: 185, height: 145, type: "cliff" },
      // Shifting platforms oscillating horizontally and vertically
      {
        x: 225, y: 470, baseX: 225, baseY: 470, width: 78, height: 28,
        type: "moving", moveX: 0, moveY: 42, speed: 1.6, phase: 0,
      },
      {
        x: 360, y: 445, baseX: 360, baseY: 445, width: 82, height: 28,
        type: "moving", moveX: 48, moveY: 0, speed: 1.4, phase: 1.5,
      },
      {
        x: 500, y: 465, baseX: 500, baseY: 465, width: 78, height: 28,
        type: "moving", moveX: 0, moveY: 48, speed: 1.9, phase: 3.0,
      },
    ],
    steamVents: [
      { x: 150, y: 455, width: 20, height: 68, cycle: 3.6, activeDuration: 1.2, phase: 0.4 },
      { x: 392, y: 445, width: 20, height: 68, cycle: 3.2, activeDuration: 1.1, phase: 1.6 },
      { x: 642, y: 455, width: 20, height: 68, cycle: 3.8, activeDuration: 1.2, phase: 2.8 },
    ],
    obstacles: [
      { x: 24, y: 417, width: 34, height: 38 },
      { x: 96, y: 425, width: 30, height: 30 },
      { x: 680, y: 415, width: 32, height: 40 },
    ],
    samples: [
      { x: 66, y: 410, width: 20, height: 26, value: 15, collected: false, phase: 0.2 },
      { x: 254, y: 395, width: 20, height: 26, value: 20, collected: false, phase: 1.1 },
      { x: 390, y: 395, width: 20, height: 26, value: 25, collected: false, phase: 2.0 },
      { x: 528, y: 390, width: 20, height: 26, value: 20, collected: false, phase: 2.9 },
      { x: 626, y: 410, width: 20, height: 26, value: 25, collected: false, phase: 3.8 },
      { x: 730, y: 365, width: 20, height: 26, value: 30, collected: false, phase: 4.7 },
    ],
  },
];

let currentLevelIndex = 0;
let LEVEL_CONFIG = {
  level: LEVELS[0].level,
  name: LEVELS[0].name,
  hazardLevel: LEVELS[0].hazardLevel,
  timeLimit: LEVELS[0].timeLimit,
  lavaDamage: LEVELS[0].lavaDamage,
  ventDamage: LEVELS[0].ventDamage,
};

const levelState = {
  status: "playing", // "playing" | "complete" | "gameover"
  allSamplesCollected: false,
  extractionZone: { x: 718, y: 407, width: 56, height: 48 },
  elapsedTime: 0,
  timeRemaining: LEVEL_CONFIG.timeLimit,
  failReason: "",
  bestTime: null,
  activity: 0, // 0.0 (calm) -> 1.0 (intense)
  shakeTimer: 0,
  shakeIntensity: 0,
};

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

// Falling magma rock hazards spawned by volcanic activity
const magmaRocks = [];
let rockSpawnTimer = 2.6;

function triggerShake(intensity = 6, duration = 0.25) {
  levelState.shakeIntensity = Math.max(levelState.shakeIntensity, intensity);
  levelState.shakeTimer = Math.max(levelState.shakeTimer, duration);
}

function damagePlayer(amount) {
  if (player.invincibleTimer > 0 || !player.isAlive || levelState.status !== "playing") return;
  player.health = Math.max(0, player.health - amount);
  player.invincibleTimer = 1.1;
  triggerShake(7, 0.28);
  if (player.health <= 0) {
    player.isAlive = false;
    levelState.failReason = "Out of Health!";
    levelState.status = "gameover";
  }
}

function loadLevel(levelNumber) {
  currentLevelIndex = Math.max(0, Math.min(LEVELS.length - 1, levelNumber - 1));
  const data = LEVELS[currentLevelIndex];
  LEVEL_CONFIG = {
    level: data.level,
    name: data.name,
    hazardLevel: data.hazardLevel,
    timeLimit: data.timeLimit,
    lavaDamage: data.lavaDamage,
    ventDamage: data.ventDamage,
    rockSpawnBase: data.rockSpawnBase ?? 2.5,
    rockSpawnMin: data.rockSpawnMin ?? 0.75,
  };
  platforms.length = 0;
  for (const p of data.platforms) platforms.push({ ...p });
  steamVents.length = 0;
  for (const v of data.steamVents) steamVents.push({ ...v });
  obstacles.length = 0;
  for (const o of data.obstacles) obstacles.push({ ...o });
  samples.length = 0;
  for (const s of data.samples) samples.push({ ...s, collected: false });
  resetLevel();
}

function updateMovingPlatforms(t) {
  for (const p of platforms) {
    if (p.type !== "moving") continue;
    const prevX = p.x;
    const prevY = p.y;
    p.x = p.baseX + Math.sin(t * p.speed + p.phase) * p.moveX;
    p.y = p.baseY + Math.cos(t * p.speed + p.phase) * p.moveY;
    p.dx = p.x - prevX;
    p.dy = p.y - prevY;

    // Carry the player smoothly when standing on top of a shifting platform
    const onTop =
      player.x + player.width > prevX &&
      player.x < prevX + p.width &&
      Math.abs(player.y + player.height - prevY) <= 4;
    if (onTop) {
      player.x += p.dx;
      player.y += p.dy;
    }
  }
}

function drawMovingPlatforms() {
  for (const p of platforms) {
    if (p.type !== "moving") continue;
    ctx.save();

    // Faint dashed travel track showing where the platform shifts
    ctx.strokeStyle = "rgba(251, 146, 60, 0.25)";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(p.baseX - p.moveX + p.width / 2, p.baseY - p.moveY + p.height / 2);
    ctx.lineTo(p.baseX + p.moveX + p.width / 2, p.baseY + p.moveY + p.height / 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#292524";
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.width, p.height, 6);
    ctx.fill();
    ctx.stroke();

    // Glowing magma trim underneath
    ctx.fillStyle = "rgba(251, 146, 60, 0.55)";
    ctx.fillRect(p.x + 8, p.y + p.height - 5, p.width - 16, 3);
    ctx.restore();
  }
}

function resetLevel() {
  levelState.status = "playing";
  levelState.allSamplesCollected = false;
  levelState.elapsedTime = 0;
  levelState.timeRemaining = LEVEL_CONFIG.timeLimit;
  levelState.failReason = "";
  levelState.scoreBreakdown = null;
  levelState.activity = 0;
  levelState.shakeTimer = 0;
  levelState.shakeIntensity = 0;
  magmaRocks.length = 0;
  rockSpawnTimer = 2.6;
  player.x = 120;
  player.y = GAME_CONFIG.groundY - player.height;
  player.vx = 0;
  player.vy = 0;
  player.facing = 1;
  player.health = player.maxHealth;
  player.score = 0;
  player.isAlive = true;
  player.invincibleTimer = 0;
  pickupPopups.length = 0;
  pickupParticles.length = 0;
  for (const s of samples) s.collected = false;
  resetKeys();
}

// Solid platforms matching the cliffs and stepping basalt rocks
const platforms = [
  { x: 0, y: 455, width: 205, height: 145, type: "cliff" },
  { x: 595, y: 455, width: 205, height: 145, type: "cliff" },
  // Wide, low-hazard stepping basalt rocks across the chasm
  { x: 245, y: 472, width: 88, height: 34, type: "rock" },
  { x: 356, y: 462, width: 92, height: 34, type: "rock" },
  { x: 471, y: 472, width: 88, height: 34, type: "rock" },
];

// Gentle steam vents (low hazard: long warning cycle, low damage)
const steamVents = [
  { x: 280, y: 472, width: 20, height: 58, cycle: 4.5, activeDuration: 1.1, phase: 0 },
  { x: 505, y: 472, width: 20, height: 58, cycle: 5.0, activeDuration: 1.1, phase: 2.2 },
];

// Solid volcanic boulder obstacles (spaced out for easy navigation)
const obstacles = [
  { x: 26, y: 425, width: 32, height: 30 },
  { x: 690, y: 425, width: 36, height: 30 },
];

// Collectible volcanic sample objects (glowing magma crystals)
const samples = [
  { x: 162, y: 412, width: 20, height: 26, value: 10, collected: false, phase: 0 },
  { x: 285, y: 440, width: 20, height: 26, value: 15, collected: false, phase: 1.2 },
  { x: 390, y: 426, width: 20, height: 26, value: 20, collected: false, phase: 2.4 },
  { x: 495, y: 444, width: 20, height: 26, value: 15, collected: false, phase: 3.6 },
  { x: 616, y: 410, width: 20, height: 26, value: 25, collected: false, phase: 4.8 },
];

// Pickup feedback effects (floating popups and sparkle bursts)
const pickupPopups = [];
const pickupParticles = [];

function spawnPickupEffect(sample) {
  const cx = sample.x + sample.width / 2;
  const cy = sample.y + sample.height / 2;

  pickupPopups.push({
    x: cx,
    y: cy - 8,
    text: `+${sample.value}`,
    life: 1.0,
    maxLife: 1.0,
  });

  for (let i = 0; i < 12; i++) {
    const angle = (Math.PI * 2 * i) / 12 + Math.random() * 0.3;
    const speed = 45 + Math.random() * 85;
    pickupParticles.push({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 20,
      size: 2 + Math.random() * 2.5,
      color: i % 2 === 0 ? "#fde047" : "#f97316",
      life: 0.55 + Math.random() * 0.25,
      maxLife: 0.8,
    });
  }
}

function detectSamplePickups() {
  for (const sample of samples) {
    if (!sample.collected && isColliding(player, sample)) {
      sample.collected = true;
      player.score += sample.value;
      spawnPickupEffect(sample);
    }
  }
}

function updatePickupEffects(dt) {
  for (let i = pickupPopups.length - 1; i >= 0; i--) {
    const p = pickupPopups[i];
    p.y -= 38 * dt;
    p.life -= dt;
    if (p.life <= 0) pickupPopups.splice(i, 1);
  }

  for (let i = pickupParticles.length - 1; i >= 0; i--) {
    const pt = pickupParticles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 120 * dt;
    pt.life -= dt;
    if (pt.life <= 0) pickupParticles.splice(i, 1);
  }
}

function isColliding(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

// Player character properties
const player = {
  x: 120,
  y: GAME_CONFIG.groundY - 48,
  width: 28,
  height: 48,
  vx: 0,
  vy: 0,
  speed: 220,
  sprintMultiplier: 1.45,
  acceleration: 1800,
  friction: 1500,
  jumpForce: -520,
  onGround: true,
  facing: 1, // 1 = right, -1 = left
  walkCycle: 0,
  health: 100,
  maxHealth: 100,
  invincibleTimer: 0,
  score: 0,
  isAlive: true,
};

// Keyboard input state
const keys = {
  left: false,
  right: false,
  up: false,
  down: false,
  sprint: false,
};

// Track last pressed horizontal/vertical direction for instant reversal
let lastDirX = 0;
let lastDirY = 0;

function resetKeys() {
  keys.left = false;
  keys.right = false;
  keys.up = false;
  keys.down = false;
  keys.sprint = false;
  lastDirX = 0;
  lastDirY = 0;
}

function handleKeyChange(e, isPressed) {
  if (isPressed && e.repeat) return;

  if (isPressed && levelState.status === "complete") {
    if (e.code === "Enter" && currentLevelIndex < LEVELS.length - 1) {
      loadLevel(currentLevelIndex + 2);
      e.preventDefault();
      return;
    }
    if (currentLevelIndex >= LEVELS.length - 1 && (e.code === "Enter" || e.code === "KeyR")) {
      loadLevel(1);
      e.preventDefault();
      return;
    }
    if (e.code === "KeyR") {
      resetLevel();
      e.preventDefault();
      return;
    }
  }
  if (isPressed && levelState.status === "gameover") {
    if (e.code === "KeyR" || e.code === "Enter") {
      resetLevel();
      e.preventDefault();
      return;
    }
    if (e.code === "KeyN") {
      loadLevel(1);
      e.preventDefault();
      return;
    }
  }

  switch (e.code) {
    case "ArrowLeft":
    case "KeyA":
      keys.left = isPressed;
      if (isPressed) lastDirX = -1;
      e.preventDefault();
      break;
    case "ArrowRight":
    case "KeyD":
      keys.right = isPressed;
      if (isPressed) lastDirX = 1;
      e.preventDefault();
      break;
    case "ArrowUp":
    case "KeyW":
      keys.up = isPressed;
      if (isPressed) lastDirY = -1;
      e.preventDefault();
      break;
    case "ArrowDown":
    case "KeyS":
      keys.down = isPressed;
      if (isPressed) lastDirY = 1;
      e.preventDefault();
      break;
    case "ShiftLeft":
    case "ShiftRight":
      keys.sprint = isPressed;
      break;
  }
}

window.addEventListener("keydown", (e) => handleKeyChange(e, true));
window.addEventListener("keyup", (e) => handleKeyChange(e, false));
window.addEventListener("blur", resetKeys);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) resetKeys();
});

function approach(current, target, maxDelta) {
  if (current < target) return Math.min(current + maxDelta, target);
  if (current > target) return Math.max(current - maxDelta, target);
  return target;
}

function updateVolcanicHazards(dt, t) {
  if (levelState.status !== "playing") return;

  levelState.elapsedTime += dt;
  levelState.timeRemaining = Math.max(0, levelState.timeRemaining - dt);
  if (levelState.timeRemaining <= 0) {
    levelState.failReason = "Time's Up!";
    levelState.status = "gameover";
    return;
  }
  const collectedCount = samples.filter((s) => s.collected).length;
  // Activity increases with collected samples and elapsed time
  const sampleFactor = collectedCount / samples.length;
  const timeFactor = Math.min(1, levelState.elapsedTime / 60);
  levelState.activity = Math.min(1, sampleFactor * 0.65 + timeFactor * 0.35);

  if (player.invincibleTimer > 0) {
    player.invincibleTimer = Math.max(0, player.invincibleTimer - dt);
  }
  if (levelState.shakeTimer > 0) {
    levelState.shakeTimer = Math.max(0, levelState.shakeTimer - dt);
    if (levelState.shakeTimer === 0) levelState.shakeIntensity = 0;
  }

  // Spawn falling magma rocks faster as volcanic activity rises
  rockSpawnTimer -= dt;
  if (rockSpawnTimer <= 0) {
    const x = 60 + Math.random() * (GAME_CONFIG.width - 120);
    const radius = 8 + Math.random() * 5;
    magmaRocks.push({
      x,
      y: -radius * 2,
      radius,
      speedY: 160 + levelState.activity * 130 + Math.random() * 40,
      speedX: (Math.random() - 0.5) * 40,
    });
    rockSpawnTimer = Math.max(
      LEVEL_CONFIG.rockSpawnMin ?? 0.75,
      (LEVEL_CONFIG.rockSpawnBase ?? 2.5) - levelState.activity * 1.45
    );
  }

  // Update magma rocks and check collision with player
  for (let i = magmaRocks.length - 1; i >= 0; i--) {
    const r = magmaRocks[i];
    r.x += r.speedX * dt;
    r.y += r.speedY * dt;

    const rockBox = {
      x: r.x - r.radius,
      y: r.y - r.radius,
      width: r.radius * 2,
      height: r.radius * 2,
    };
    if (isColliding(player, rockBox)) {
      damagePlayer(LEVEL_CONFIG.lavaDamage);
      magmaRocks.splice(i, 1);
      continue;
    }

    if (r.y - r.radius > GAME_CONFIG.height) {
      magmaRocks.splice(i, 1);
    }
  }

  // Check active steam vents
  for (const vent of steamVents) {
    const cyclePos = (t + vent.phase) % vent.cycle;
    const isActive = cyclePos < vent.activeDuration;
    if (isActive) {
      const ventBox = {
        x: vent.x,
        y: vent.y - vent.height,
        width: vent.width,
        height: vent.height,
      };
      if (isColliding(player, ventBox)) {
        damagePlayer(LEVEL_CONFIG.ventDamage);
      }
    }
  }
}

function drawMagmaRocks() {
  for (const r of magmaRocks) {
    // Glowing outer trail
    const grad = ctx.createRadialGradient(r.x, r.y, 2, r.x, r.y, r.radius * 2.1);
    grad.addColorStop(0, "rgba(253, 224, 71, 0.9)");
    grad.addColorStop(0.45, "rgba(249, 115, 22, 0.6)");
    grad.addColorStop(1, "rgba(234, 88, 12, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Molten rock core
    ctx.fillStyle = "#292524";
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#fb923c";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function updatePlayer(dt) {
  if (!player.isAlive || levelState.status !== "playing") return;

  let moveX = 0;
  let moveY = 0;

  if (keys.left && keys.right) moveX = lastDirX;
  else if (keys.left) moveX = -1;
  else if (keys.right) moveX = 1;

  if (keys.up && keys.down) moveY = lastDirY;
  else if (keys.up) moveY = -1;
  else if (keys.down) moveY = 1;

  // Normalize diagonal movement so speed stays consistent
  if (moveX !== 0 && moveY !== 0) {
    const inv = 1 / Math.SQRT2;
    moveX *= inv;
    moveY *= inv;
  }

  const maxSpeed = keys.sprint
    ? player.speed * player.sprintMultiplier
    : player.speed;

  const targetVx = moveX * maxSpeed;
  const targetVy = moveY * maxSpeed;

  const rateX = moveX !== 0 ? player.acceleration : player.friction;
  const rateY = moveY !== 0 ? player.acceleration : player.friction;

  player.vx = approach(player.vx, targetVx, rateX * dt);
  player.vy = approach(player.vy, targetVy, rateY * dt);

  if (moveX !== 0) {
    player.facing = moveX > 0 ? 1 : -1;
  }

  player.x += player.vx * dt;
  const solids = [...platforms, ...obstacles];
  for (const solid of solids) {
    if (isColliding(player, solid)) {
      if (player.vx > 0) {
        player.x = solid.x - player.width;
      } else if (player.vx < 0) {
        player.x = solid.x + solid.width;
      }
      player.vx = 0;
    }
  }

  player.y += player.vy * dt;
  player.onGround = false;
  for (const solid of solids) {
    if (isColliding(player, solid)) {
      if (player.vy > 0) {
        player.y = solid.y - player.height;
        player.onGround = true;
      } else if (player.vy < 0) {
        player.y = solid.y + solid.height;
      }
      player.vy = 0;
    }
  }

  // Collect volcanic samples on overlap
  detectSamplePickups();
  updatePickupEffects(dt);

  // Check Level 1 objective & completion conditions
  if (!levelState.allSamplesCollected) {
    levelState.allSamplesCollected = samples.every((s) => s.collected);
  } else if (isColliding(player, levelState.extractionZone)) {
    levelState.status = "complete";
    player.vx = 0;
    player.vy = 0;
    const sampleScore = player.score;
    const timeBonus = Math.round(levelState.timeRemaining * 10);
    const healthBonus = Math.round(player.health * 2);
    const totalScore = sampleScore + timeBonus + healthBonus;
    player.score = totalScore;
    levelState.scoreBreakdown = { sampleScore, timeBonus, healthBonus, totalScore };
    if (levelState.bestTime === null || levelState.elapsedTime < levelState.bestTime) {
      levelState.bestTime = levelState.elapsedTime;
    }
  }

  // Advance walk animation proportional to movement speed
  const speedMag = Math.hypot(player.vx, player.vy);
  if (speedMag > 10) {
    player.walkCycle += (speedMag / 22) * dt;
  } else {
    player.walkCycle = 0;
  }

  // Keep player within canvas boundaries and stop velocity on wall hit
  const maxX = GAME_CONFIG.width - player.width;
  const maxY = GAME_CONFIG.height - player.height;
  if (player.x < 0) {
    player.x = 0;
    player.vx = 0;
  } else if (player.x > maxX) {
    player.x = maxX;
    player.vx = 0;
  }
  if (player.y < 0) {
    player.y = 0;
    player.vy = 0;
  } else if (player.y > maxY) {
    player.y = maxY;
    player.vy = 0;
  }
}

let animationTime = 0;

// Ember particles rising from the volcano and lava
const embers = Array.from({ length: 45 }, () => createEmber(true));

// Drifting volcanic smoke puffs
const smokePuffs = Array.from({ length: 12 }, (_, i) => ({
  x: 400 + (Math.random() - 0.5) * 80,
  y: 120 - i * 18,
  radius: 26 + Math.random() * 28,
  speedX: 8 + Math.random() * 14,
  speedY: -12 - Math.random() * 12,
  alpha: 0.12 + Math.random() * 0.16,
  phase: Math.random() * Math.PI * 2,
}));

function createEmber(randomY = false) {
  return {
    x: Math.random() * GAME_CONFIG.width,
    y: randomY ? Math.random() * GAME_CONFIG.height : GAME_CONFIG.height - 60 + Math.random() * 40,
    size: 1.5 + Math.random() * 2.5,
    speedY: 25 + Math.random() * 55,
    drift: (Math.random() - 0.5) * 24,
    alpha: 0.5 + Math.random() * 0.5,
    flickerSpeed: 3 + Math.random() * 5,
    color: Math.random() > 0.35 ? "#ff9f1c" : "#ff4d00",
  };
}

function configureCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = GAME_CONFIG.width * dpr;
  canvas.height = GAME_CONFIG.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawSky(t) {
  const sky = ctx.createLinearGradient(0, 0, 0, GAME_CONFIG.height);
  sky.addColorStop(0, "#140b14");
  sky.addColorStop(0.32, "#2f121a");
  sky.addColorStop(0.62, "#6b1f18");
  sky.addColorStop(0.85, "#b83b14");
  sky.addColorStop(1, "#f97316");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, GAME_CONFIG.width, GAME_CONFIG.height);

  // Pulsing volcanic horizon glow
  const pulse = 0.25 + Math.sin(t * 1.4) * 0.06;
  const glow = ctx.createRadialGradient(400, 175, 20, 400, 175, 340);
  glow.addColorStop(0, `rgba(255, 160, 40, ${pulse + 0.15})`);
  glow.addColorStop(0.5, `rgba(220, 60, 15, ${pulse})`);
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, GAME_CONFIG.width, GAME_CONFIG.height);
}

function drawSmoke(dt, t) {
  for (const puff of smokePuffs) {
    puff.x += puff.speedX * dt + Math.sin(t + puff.phase) * 6 * dt;
    puff.y += puff.speedY * dt;
    puff.radius += 5 * dt;

    if (puff.y + puff.radius < -40 || puff.x - puff.radius > GAME_CONFIG.width + 60) {
      puff.x = 400 + (Math.random() - 0.5) * 70;
      puff.y = 148 + Math.random() * 16;
      puff.radius = 22 + Math.random() * 16;
      puff.alpha = 0.14 + Math.random() * 0.14;
    }

    const grad = ctx.createRadialGradient(
      puff.x,
      puff.y,
      puff.radius * 0.2,
      puff.x,
      puff.y,
      puff.radius
    );
    grad.addColorStop(0, `rgba(38, 26, 26, ${puff.alpha})`);
    grad.addColorStop(1, "rgba(38, 26, 26, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(puff.x, puff.y, puff.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDistantMountains() {
  // Back range
  ctx.fillStyle = "#2b1215";
  ctx.beginPath();
  ctx.moveTo(0, 420);
  ctx.lineTo(95, 310);
  ctx.lineTo(190, 365);
  ctx.lineTo(285, 290);
  ctx.lineTo(520, 295);
  ctx.lineTo(630, 355);
  ctx.lineTo(720, 280);
  ctx.lineTo(800, 340);
  ctx.lineTo(800, 600);
  ctx.lineTo(0, 600);
  ctx.closePath();
  ctx.fill();
}

function drawVolcano(t) {
  // Main volcano cone
  const coneGrad = ctx.createLinearGradient(400, 140, 400, 470);
  coneGrad.addColorStop(0, "#3d1812");
  coneGrad.addColorStop(0.55, "#231010");
  coneGrad.addColorStop(1, "#160a0a");
  ctx.fillStyle = coneGrad;

  ctx.beginPath();
  ctx.moveTo(140, 470);
  ctx.lineTo(315, 225);
  ctx.lineTo(350, 152);
  ctx.lineTo(450, 152);
  ctx.lineTo(490, 235);
  ctx.lineTo(665, 470);
  ctx.closePath();
  ctx.fill();

  // Crater rim glow
  const rimPulse = 0.8 + Math.sin(t * 2.5) * 0.15;
  ctx.fillStyle = `rgba(255, 130, 20, ${rimPulse})`;
  ctx.beginPath();
  ctx.ellipse(400, 154, 48, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fde047";
  ctx.beginPath();
  ctx.ellipse(400, 153, 28, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flowing lava streams down the volcano
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const drawLavaStream = (points, width, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i][0], points[i][1]);
    }
    ctx.stroke();
  };

  const leftStream = [
    [378, 158],
    [360, 210],
    [340, 260],
    [318, 315],
    [292, 375],
    [262, 445],
  ];
  const centerStream = [
    [412, 160],
    [420, 220],
    [408, 285],
    [428, 355],
    [415, 430],
    [432, 475],
  ];
  const rightStream = [
    [436, 158],
    [460, 218],
    [475, 275],
    [515, 345],
    [535, 420],
    [560, 470],
  ];

  // Outer glow
  ctx.shadowColor = "#ff5500";
  ctx.shadowBlur = 14;
  drawLavaStream(leftStream, 10, "#ea580c");
  drawLavaStream(centerStream, 12, "#ea580c");
  drawLavaStream(rightStream, 8, "#ea580c");

  // Hot inner core
  ctx.shadowBlur = 0;
  drawLavaStream(leftStream, 4, "#fde047");
  drawLavaStream(centerStream, 5, "#fef08a");
  drawLavaStream(rightStream, 3.5, "#fde047");
  ctx.restore();
}

function drawMidgroundCliffs() {
  // Left dark ridge
  ctx.fillStyle = "#1c0e0e";
  ctx.beginPath();
  ctx.moveTo(0, 390);
  ctx.lineTo(80, 360);
  ctx.lineTo(155, 405);
  ctx.lineTo(235, 435);
  ctx.lineTo(290, 480);
  ctx.lineTo(0, 480);
  ctx.closePath();
  ctx.fill();

  // Right dark ridge
  ctx.beginPath();
  ctx.moveTo(800, 385);
  ctx.lineTo(710, 360);
  ctx.lineTo(640, 400);
  ctx.lineTo(575, 440);
  ctx.lineTo(510, 485);
  ctx.lineTo(800, 485);
  ctx.closePath();
  ctx.fill();
}

function drawLavaRiver(t) {
  const lavaTop = 472;
  const lavaGrad = ctx.createLinearGradient(0, lavaTop, 0, GAME_CONFIG.height);
  lavaGrad.addColorStop(0, "#fb923c");
  lavaGrad.addColorStop(0.28, "#ea580c");
  lavaGrad.addColorStop(0.7, "#b91c1c");
  lavaGrad.addColorStop(1, "#7f1d1d");
  ctx.fillStyle = lavaGrad;
  ctx.fillRect(0, lavaTop, GAME_CONFIG.width, GAME_CONFIG.height - lavaTop);

  // Shimmering molten ripples
  ctx.strokeStyle = "rgba(254, 240, 138, 0.5)";
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 6; i++) {
    const y = lavaTop + 12 + i * 16;
    const offset = Math.sin(t * 1.8 + i * 1.3) * 18;
    ctx.beginPath();
    ctx.moveTo(120 + i * 35 + offset, y);
    ctx.quadraticCurveTo(220 + i * 35 + offset, y - 5, 310 + i * 35 + offset, y);
    ctx.stroke();
  }
}

function drawForegroundTerrain() {
  // Left expedition cliff ledge
  ctx.fillStyle = "#120909";
  ctx.beginPath();
  ctx.moveTo(0, 455);
  ctx.lineTo(190, 455);
  ctx.lineTo(225, 488);
  ctx.lineTo(205, 540);
  ctx.lineTo(240, 600);
  ctx.lineTo(0, 600);
  ctx.closePath();
  ctx.fill();

  // Warm rim highlight on left ledge
  ctx.strokeStyle = "#9a3412";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 456);
  ctx.lineTo(190, 456);
  ctx.stroke();

  // Right expedition cliff ledge
  ctx.fillStyle = "#120909";
  ctx.beginPath();
  ctx.moveTo(800, 455);
  ctx.lineTo(610, 455);
  ctx.lineTo(575, 492);
  ctx.lineTo(595, 545);
  ctx.lineTo(560, 600);
  ctx.lineTo(800, 600);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "#9a3412";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(610, 456);
  ctx.lineTo(800, 456);
  ctx.stroke();

  // Stepping basalt rocks across the lava chasm
  const rocks = [
    { x: 295, y: 492, w: 68, h: 24 },
    { x: 400, y: 478, w: 74, h: 26 },
    { x: 505, y: 496, w: 66, h: 24 },
  ];

  for (const rock of rocks) {
    ctx.fillStyle = "#1a0d0d";
    ctx.beginPath();
    ctx.moveTo(rock.x - rock.w / 2, rock.y + 4);
    ctx.lineTo(rock.x - rock.w / 2 + 10, rock.y - 8);
    ctx.lineTo(rock.x + rock.w / 2 - 10, rock.y - 8);
    ctx.lineTo(rock.x + rock.w / 2, rock.y + 4);
    ctx.lineTo(rock.x + rock.w / 2 - 12, rock.y + rock.h);
    ctx.lineTo(rock.x - rock.w / 2 + 12, rock.y + rock.h);
    ctx.closePath();
    ctx.fill();

    // Top basalt edge highlight
    ctx.strokeStyle = "#c2410c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rock.x - rock.w / 2 + 10, rock.y - 8);
    ctx.lineTo(rock.x + rock.w / 2 - 10, rock.y - 8);
    ctx.stroke();
  }

  // Expedition marker flag on left cliff
  ctx.strokeStyle = "#d6d3d1";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(78, 455);
  ctx.lineTo(78, 412);
  ctx.stroke();

  ctx.fillStyle = "#facc15";
  ctx.beginPath();
  ctx.moveTo(79, 412);
  ctx.lineTo(108, 421);
  ctx.lineTo(79, 430);
  ctx.closePath();
  ctx.fill();

  // Solid volcanic boulder obstacles
  for (const obs of obstacles) {
    ctx.fillStyle = "#292524";
    ctx.beginPath();
    ctx.moveTo(obs.x + 2, obs.y + obs.height);
    ctx.lineTo(obs.x, obs.y + obs.height * 0.45);
    ctx.lineTo(obs.x + obs.width * 0.3, obs.y);
    ctx.lineTo(obs.x + obs.width * 0.78, obs.y + obs.height * 0.12);
    ctx.lineTo(obs.x + obs.width, obs.y + obs.height * 0.58);
    ctx.lineTo(obs.x + obs.width - 2, obs.y + obs.height);
    ctx.closePath();
    ctx.fill();

    // Subtle ember rim highlight on top edge
    ctx.strokeStyle = "#7c2d12";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(obs.x, obs.y + obs.height * 0.45);
    ctx.lineTo(obs.x + obs.width * 0.3, obs.y);
    ctx.lineTo(obs.x + obs.width * 0.78, obs.y + obs.height * 0.12);
    ctx.stroke();
  }
}

function drawEmbers(dt, t) {
  for (let i = 0; i < embers.length; i++) {
    const e = embers[i];
    e.y -= e.speedY * dt;
    e.x += (e.drift + Math.sin(t * 2 + i) * 10) * dt;

    if (e.y < -10 || e.x < -10 || e.x > GAME_CONFIG.width + 10) {
      embers[i] = createEmber(false);
      continue;
    }

    const flicker = 0.6 + 0.4 * Math.sin(t * e.flickerSpeed + i);
    ctx.fillStyle = e.color;
    ctx.globalAlpha = e.alpha * flicker;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSamples(t) {
  for (const s of samples) {
    if (s.collected) continue;

    const bob = Math.sin(t * 3.2 + s.phase) * 4;
    const cx = s.x + s.width / 2;
    const cy = s.y + s.height / 2 + bob;
    const pulse = 0.75 + Math.sin(t * 4.5 + s.phase) * 0.25;

    ctx.save();

    // Glowing radial aura
    const aura = ctx.createRadialGradient(cx, cy, 2, cx, cy, 22);
    aura.addColorStop(0, `rgba(253, 224, 71, ${0.45 * pulse})`);
    aura.addColorStop(0.5, `rgba(249, 115, 22, ${0.25 * pulse})`);
    aura.addColorStop(1, "rgba(249, 115, 22, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fill();

    // Faceted volcanic crystal body
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.moveTo(cx, cy - 13);
    ctx.lineTo(cx + 9, cy - 2);
    ctx.lineTo(cx + 6, cy + 12);
    ctx.lineTo(cx, cy + 14);
    ctx.lineTo(cx - 6, cy + 12);
    ctx.lineTo(cx - 9, cy - 2);
    ctx.closePath();
    ctx.fill();

    // Bright inner facet
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.moveTo(cx, cy - 10);
    ctx.lineTo(cx + 5, cy - 1);
    ctx.lineTo(cx, cy + 9);
    ctx.lineTo(cx - 4, cy - 1);
    ctx.closePath();
    ctx.fill();

    // Specular glint
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(cx - 2, cy - 5, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function drawPlayer(t) {
  const isMoving = Math.hypot(player.vx, player.vy) > 10;
  const bob = isMoving ? Math.abs(Math.sin(player.walkCycle)) * -3 : Math.sin(t * 4) * 1.2;
  const legSwing = isMoving ? Math.sin(player.walkCycle) * 5 : 0;
  const lean = (player.vx / (player.speed * player.sprintMultiplier)) * 0.12 * player.facing;

  ctx.save();
  if (player.invincibleTimer > 0 && Math.floor(player.invincibleTimer * 12) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }
  ctx.translate(player.x + player.width / 2, player.y + player.height);
  ctx.scale(player.facing, 1);

  // Soft ground shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(lean);

  // Backpack
  ctx.fillStyle = "#92400e";
  ctx.fillRect(-15, -34 + bob, 9, 20);
  ctx.fillStyle = "#b45309";
  ctx.fillRect(-14, -32 + bob, 7, 6);

  // Legs / boots
  ctx.fillStyle = "#334155";
  ctx.fillRect(-8 + legSwing, -16, 6, 12);
  ctx.fillRect(2 - legSwing, -16, 6, 12);
  ctx.fillStyle = "#1f2937";
  ctx.fillRect(-9 + legSwing, -6, 8, 6);
  ctx.fillRect(2 - legSwing, -6, 9, 6);

  // Explorer jacket (torso)
  ctx.fillStyle = "#0ea5e9";
  ctx.fillRect(-10, -34 + bob, 20, 20);
  // Jacket stripe
  ctx.fillStyle = "#facc15";
  ctx.fillRect(-10, -24 + bob, 20, 3);

  // Arm
  ctx.fillStyle = "#0284c7";
  ctx.fillRect(6, -32 + bob, 6, 14);
  ctx.fillStyle = "#f5d0a9";
  ctx.fillRect(6, -19 + bob, 5, 4);

  // Head
  ctx.fillStyle = "#f5d0a9";
  ctx.beginPath();
  ctx.arc(1, -40 + bob, 8.5, 0, Math.PI * 2);
  ctx.fill();

  // Eye
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(4, -42 + bob, 2.5, 2.5);

  // Expedition helmet
  ctx.fillStyle = "#eab308";
  ctx.beginPath();
  ctx.arc(0, -42 + bob, 9.5, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-10, -43 + bob, 22, 3);

  // Glowing headlamp
  ctx.fillStyle = "#fef08a";
  ctx.beginPath();
  ctx.arc(9, -45 + bob, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Subtle headlamp beam
  const beamGrad = ctx.createLinearGradient(11, -45 + bob, 58, -45 + bob);
  beamGrad.addColorStop(0, "rgba(254, 240, 138, 0.28)");
  beamGrad.addColorStop(1, "rgba(254, 240, 138, 0)");
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(10, -46 + bob);
  ctx.lineTo(58, -58 + bob);
  ctx.lineTo(58, -32 + bob);
  ctx.lineTo(10, -44 + bob);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawPickupEffects() {
  // Sparkle burst particles
  for (const pt of pickupParticles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Floating "+value" score popups
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 16px system-ui, -apple-system, sans-serif";
  for (const p of pickupPopups) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#140c0a";
    ctx.fillText(p.text, p.x + 1, p.y + 1);
    ctx.fillStyle = "#fde047";
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
}

function drawSteamVents(t) {
  for (const vent of steamVents) {
    const cyclePos = (t + vent.phase) % vent.cycle;
    const isActive = cyclePos < vent.activeDuration;
    const isWarning = !isActive && cyclePos > vent.cycle - 0.8;

    // Vent nozzle base
    ctx.fillStyle = "#44403c";
    ctx.fillRect(vent.x, vent.y - 6, vent.width, 8);

    if (isWarning) {
      // Gentle pulsing indicator before steam puffs
      const warnAlpha = 0.35 + Math.sin(t * 16) * 0.25;
      ctx.fillStyle = `rgba(251, 146, 60, ${warnAlpha})`;
      ctx.beginPath();
      ctx.ellipse(vent.x + vent.width / 2, vent.y - 10, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (isActive) {
      const grad = ctx.createLinearGradient(0, vent.y - 6, 0, vent.y - vent.height);
      grad.addColorStop(0, "rgba(255, 237, 213, 0.72)");
      grad.addColorStop(0.55, "rgba(253, 186, 116, 0.45)");
      grad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(vent.x + 2, vent.y - 6);
      ctx.lineTo(vent.x - 6, vent.y - vent.height);
      ctx.lineTo(vent.x + vent.width + 6, vent.y - vent.height);
      ctx.lineTo(vent.x + vent.width - 2, vent.y - 6);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawExtractionZone(t) {
  const z = levelState.extractionZone;
  const ready = levelState.allSamplesCollected;
  const cx = z.x + z.width / 2;
  const pulse = 0.65 + Math.sin(t * 4) * 0.25;

  ctx.save();
  // Vertical beacon light column
  const beam = ctx.createLinearGradient(0, z.y + z.height, 0, z.y - 95);
  if (ready) {
    beam.addColorStop(0, `rgba(34, 197, 94, ${0.42 * pulse})`);
    beam.addColorStop(1, "rgba(34, 197, 94, 0)");
  } else {
    beam.addColorStop(0, "rgba(148, 163, 184, 0.16)");
    beam.addColorStop(1, "rgba(148, 163, 184, 0)");
  }
  ctx.fillStyle = beam;
  ctx.fillRect(z.x, z.y - 95, z.width, z.height + 95);

  // Extraction pad on cliff
  ctx.fillStyle = ready ? "#166534" : "#334155";
  ctx.fillRect(z.x, z.y + z.height - 6, z.width, 6);
  ctx.strokeStyle = ready ? "#4ade80" : "#64748b";
  ctx.lineWidth = 2;
  ctx.strokeRect(z.x, z.y + z.height - 6, z.width, 6);

  // Label above pad
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.font = "bold 11px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = ready ? "#86efac" : "#94a3b8";
  ctx.fillText(ready ? "EXTRACT!" : "EXIT", cx, z.y - 6 + (ready ? Math.sin(t * 5) * 3 : 0));
  ctx.restore();
}

function drawHUD() {
  const collectedCount = samples.filter((s) => s.collected).length;
  const totalCount = samples.length;

  ctx.save();
  ctx.fillStyle = "rgba(20, 12, 10, 0.72)";
  ctx.strokeStyle = "rgba(249, 115, 22, 0.65)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(16, 16, 250, 108, 8);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#fdba74";
  ctx.font = "bold 12px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `Level ${LEVEL_CONFIG.level}: ${LEVEL_CONFIG.name} (${LEVEL_CONFIG.hazardLevel} Hazard)`,
    28,
    24
  );

  ctx.fillStyle = "#fde047";
  ctx.font = "bold 15px system-ui, -apple-system, sans-serif";
  ctx.fillText(`Samples: ${collectedCount} / ${totalCount}`, 28, 44);

  ctx.fillStyle = "#f8fafc";
  ctx.font = "14px system-ui, -apple-system, sans-serif";
  ctx.fillText(`Score: ${player.score}`, 152, 45);

  // Health bar
  const barX = 28;
  const barY = 70;
  const barW = 224;
  const barH = 12;
  const healthRatio = Math.max(0, player.health / player.maxHealth);
  ctx.fillStyle = "#292524";
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 4);
  ctx.fill();
  ctx.fillStyle = healthRatio > 0.4 ? "#22c55e" : "#f97316";
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW * healthRatio, barH, 4);
  ctx.fill();

  // Current objective status
  ctx.font = "12px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = levelState.allSamplesCollected ? "#86efac" : "#cbd5e1";
  const objText = levelState.allSamplesCollected
    ? "Objective: Reach the Extraction Beacon!"
    : `Objective: Collect samples (${collectedCount}/${totalCount})`;
  ctx.fillText(objText, 28, 92);

  // Countdown timer & elapsed time badge (top-right)
  const isLowTime = levelState.timeRemaining <= 15;
  ctx.fillStyle = "rgba(20, 12, 10, 0.72)";
  ctx.strokeStyle = isLowTime ? "#ef4444" : "rgba(249, 115, 22, 0.65)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(GAME_CONFIG.width - 172, 16, 156, 62, 8);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillStyle = isLowTime ? "#f87171" : "#f8fafc";
  ctx.font = "bold 20px system-ui, -apple-system, sans-serif";
  ctx.fillText(formatTime(levelState.timeRemaining), GAME_CONFIG.width - 28, 24);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "12px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `Elapsed: ${formatTime(levelState.elapsedTime)}`,
    GAME_CONFIG.width - 28,
    52
  );

  // Volcanic Activity Status badge (top-right, below timer)
  const act = levelState.activity;
  const actLabel =
    act < 0.25 ? "Calm" : act < 0.55 ? "Rising" : act < 0.8 ? "High" : "Critical";
  const actColor =
    act < 0.25 ? "#4ade80" : act < 0.55 ? "#facc15" : act < 0.8 ? "#fb923c" : "#ef4444";

  ctx.fillStyle = "rgba(20, 12, 10, 0.72)";
  ctx.strokeStyle = actColor;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(GAME_CONFIG.width - 172, 86, 156, 46, 8);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "bold 11px system-ui, -apple-system, sans-serif";
  ctx.fillText("Activity:", GAME_CONFIG.width - 160, 94);

  ctx.textAlign = "right";
  ctx.fillStyle = actColor;
  ctx.font = "bold 11px system-ui, -apple-system, sans-serif";
  ctx.fillText(actLabel, GAME_CONFIG.width - 28, 94);

  // Activity progress bar
  ctx.fillStyle = "#292524";
  ctx.beginPath();
  ctx.roundRect(GAME_CONFIG.width - 160, 113, 132, 9, 4);
  ctx.fill();
  ctx.fillStyle = actColor;
  ctx.beginPath();
  ctx.roundRect(GAME_CONFIG.width - 160, 113, 132 * act, 9, 4);
  ctx.fill();

  if (levelState.status === "complete") {
    ctx.fillStyle = "rgba(10, 6, 5, 0.72)";
    ctx.fillRect(0, 0, GAME_CONFIG.width, GAME_CONFIG.height);

    ctx.fillStyle = "#1c0f0b";
    ctx.strokeStyle = "#4ade80";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(GAME_CONFIG.width / 2 - 190, GAME_CONFIG.height / 2 - 90, 380, 180, 14);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#4ade80";
    ctx.font = "bold 28px system-ui, -apple-system, sans-serif";
    const winTitle =
      currentLevelIndex >= LEVELS.length - 1
        ? "Expedition Complete! You Win!"
        : `Level ${LEVEL_CONFIG.level} Complete!`;
    ctx.fillText(winTitle, GAME_CONFIG.width / 2, GAME_CONFIG.height / 2 - 42);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "16px system-ui, -apple-system, sans-serif";
    const sb = levelState.scoreBreakdown;
    const summaryText = sb
      ? `Samples: +${sb.sampleScore}  •  Time: +${sb.timeBonus}  •  Health: +${sb.healthBonus}`
      : `Samples: ${collectedCount}/${totalCount}   •   Score: ${player.score}`;
    ctx.fillText(summaryText, GAME_CONFIG.width / 2, GAME_CONFIG.height / 2 + 2);

    ctx.fillStyle = "#fde047";
    ctx.font = "bold 17px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `Total Score: ${player.score}`,
      GAME_CONFIG.width / 2,
      GAME_CONFIG.height / 2 + 26
    );

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "13px system-ui, -apple-system, sans-serif";
    const bestText =
      levelState.bestTime !== null ? `  •  Best: ${formatTime(levelState.bestTime)}` : "";
    ctx.fillText(
      `Time: ${formatTime(levelState.elapsedTime)}${bestText}`,
      GAME_CONFIG.width / 2,
      GAME_CONFIG.height / 2 + 46
    );

    ctx.fillStyle = "#fde047";
    ctx.font = "15px system-ui, -apple-system, sans-serif";
    const promptText =
      currentLevelIndex < LEVELS.length - 1
        ? "Press Enter for Level 2  •  R to Replay"
        : "Press Enter or R to Restart Game";
    ctx.fillText(promptText, GAME_CONFIG.width / 2, GAME_CONFIG.height / 2 + 70);
  }
  if (levelState.status === "gameover") {
    ctx.fillStyle = "rgba(10, 6, 5, 0.78)";
    ctx.fillRect(0, 0, GAME_CONFIG.width, GAME_CONFIG.height);

    ctx.fillStyle = "#1c0f0b";
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(GAME_CONFIG.width / 2 - 190, GAME_CONFIG.height / 2 - 85, 380, 170, 14);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f87171";
    ctx.font = "bold 30px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      levelState.failReason || "Expedition Failed!",
      GAME_CONFIG.width / 2,
      GAME_CONFIG.height / 2 - 30
    );

    ctx.fillStyle = "#f8fafc";
    ctx.font = "17px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `Samples: ${collectedCount}/${totalCount}   •   Score: ${player.score}`,
      GAME_CONFIG.width / 2,
      GAME_CONFIG.height / 2 + 12
    );

    ctx.fillStyle = "#fde047";
    ctx.font = "14px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      "Enter / R to Retry Level  •  N to Restart Game",
      GAME_CONFIG.width / 2,
      GAME_CONFIG.height / 2 + 52
    );
  }
  ctx.restore();
}

function render(timestamp) {
  const dt = Math.min((timestamp - animationTime) / 1000 || 0.016, 0.05);
  animationTime = timestamp;
  const t = timestamp / 1000;

  updateMovingPlatforms(t);
  updatePlayer(dt);
  updateVolcanicHazards(dt, t);

  ctx.save();
  if (levelState.shakeTimer > 0) {
    const sx = (Math.random() - 0.5) * levelState.shakeIntensity * 2;
    const sy = (Math.random() - 0.5) * levelState.shakeIntensity * 2;
    ctx.translate(sx, sy);
  }

  drawSky(t);
  drawSmoke(dt, t);
  drawDistantMountains();
  drawVolcano(t);
  drawMidgroundCliffs();
  drawLavaRiver(t);
  drawForegroundTerrain();
  drawMovingPlatforms();
  drawExtractionZone(t);
  drawSteamVents(t);
  drawMagmaRocks();
  drawSamples(t);
  drawPlayer(t);
  drawPickupEffects();
  drawEmbers(dt, t);
  ctx.restore();

  drawHUD();

  requestAnimationFrame(render);
}

function init() {
  configureCanvas();
  requestAnimationFrame(render);
}

window.addEventListener("resize", configureCanvas);
document.addEventListener("DOMContentLoaded", init);
