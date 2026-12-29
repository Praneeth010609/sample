const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const GAME_CONFIG = {
  width: 800,
  height: 600,
  backgroundColor: "#0f172a",
};

function configureCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = GAME_CONFIG.width * dpr;
  canvas.height = GAME_CONFIG.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function clearScreen() {
  ctx.fillStyle = GAME_CONFIG.backgroundColor;
  ctx.fillRect(0, 0, GAME_CONFIG.width, GAME_CONFIG.height);
}

function drawStartScreen() {
  clearScreen();

  // Subtle grid background
  ctx.strokeStyle = "rgba(56, 189, 248, 0.1)";
  ctx.lineWidth = 1;
  const gridSize = 40;
  for (let x = 0; x <= GAME_CONFIG.width; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, GAME_CONFIG.height);
    ctx.stroke();
  }
  for (let y = 0; y <= GAME_CONFIG.height; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(GAME_CONFIG.width, y);
    ctx.stroke();
  }

  // Title text
  ctx.fillStyle = "#f8fafc";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 40px system-ui, -apple-system, sans-serif";
  ctx.fillText("Game Screen Ready", GAME_CONFIG.width / 2, GAME_CONFIG.height / 2 - 20);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "18px system-ui, -apple-system, sans-serif";
  ctx.fillText("800 × 600 HTML5 Canvas", GAME_CONFIG.width / 2, GAME_CONFIG.height / 2 + 28);
}

function init() {
  configureCanvas();
  drawStartScreen();
}

window.addEventListener("resize", () => {
  configureCanvas();
  drawStartScreen();
});

document.addEventListener("DOMContentLoaded", init);
