const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const scoreEl = document.querySelector("#score");
const livesEl = document.querySelector("#lives");
const levelEl = document.querySelector("#level");
const msg = document.querySelector("#message");
const startBtn = document.querySelector("#start");
const muteBtn = document.querySelector("#mute");

const W = canvas.width;
const H = canvas.height;
const keys = new Set();
const gravity = 0.68;
let muted = false;
let running = false;
let score = 0;
let lives = 3;
let level = 1;
let pellets = [];
let orbs = [];
let enemies = [];
let sparks = [];
let power = 0;
let cameraShake = 0;

const platforms = [
  { x: 0, y: 560, w: 960, h: 40 },
  { x: 72, y: 465, w: 180, h: 18 },
  { x: 330, y: 472, w: 180, h: 18 },
  { x: 700, y: 466, w: 190, h: 18 },
  { x: 40, y: 360, w: 180, h: 18 },
  { x: 274, y: 350, w: 150, h: 18 },
  { x: 540, y: 360, w: 160, h: 18 },
  { x: 760, y: 340, w: 160, h: 18 },
  { x: 150, y: 248, w: 170, h: 18 },
  { x: 440, y: 246, w: 190, h: 18 },
  { x: 700, y: 230, w: 170, h: 18 },
  { x: 70, y: 145, w: 210, h: 18 },
  { x: 385, y: 132, w: 210, h: 18 },
  { x: 700, y: 128, w: 190, h: 18 },
  { x: 0, y: 0, w: 22, h: H },
  { x: W - 22, y: 0, w: 22, h: H }
];

const ladders = [
  { x: 235, y: 148, w: 26, h: 315 },
  { x: 610, y: 150, w: 26, h: 315 },
  { x: 825, y: 248, w: 26, h: 210 }
];

const player = { x: 58, y: 500, w: 30, h: 34, vx: 0, vy: 0, face: 1, grounded: false, climb: false };

function buildLevel() {
  pellets = [];
  orbs = [];
  platforms.filter(p => p.w > 60 && p.h < 30).forEach((p, row) => {
    for (let x = p.x + 26; x < p.x + p.w - 20; x += 32) {
      pellets.push({ x, y: p.y - 18, r: 4, t: row * 0.2 });
    }
  });
  orbs = [
    { x: 94, y: 118, r: 10 },
    { x: 834, y: 101, r: 10 },
    { x: 478, y: 219, r: 10 },
    { x: 815, y: 438, r: 10 }
  ];
  enemies = [
    ghost(820, 525, 700, 910, "#ee3e5e"),
    ghost(470, 438, 330, 510, "#21c7b7"),
    ghost(170, 214, 150, 320, "#f28d35"),
    ghost(780, 306, 700, 920, "#8f7cf7")
  ];
  power = 0;
}

function ghost(x, y, left, right, color) {
  return { x, y, w: 32, h: 30, vx: 1.45 + level * 0.18, left, right, color, scared: 0, bob: Math.random() * 9 };
}

function resetPlayer() {
  Object.assign(player, { x: 58, y: 500, vx: 0, vy: 0, face: 1, grounded: false, climb: false });
}

function startGame() {
  score = 0;
  lives = 3;
  level = 1;
  running = true;
  resetPlayer();
  buildLevel();
  msg.classList.add("hidden");
  syncHud();
}

function syncHud() {
  scoreEl.textContent = score;
  livesEl.textContent = lives;
  levelEl.textContent = level;
}

function beep(freq, dur, type = "square") {
  if (muted) return;
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.035, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

function rects(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function onLadder() {
  return ladders.some(l => player.x + player.w * 0.5 > l.x && player.x + player.w * 0.5 < l.x + l.w && player.y + player.h > l.y && player.y < l.y + l.h);
}

function movePlayer() {
  const left = keys.has("ArrowLeft") || keys.has("KeyA");
  const right = keys.has("ArrowRight") || keys.has("KeyD");
  const up = keys.has("ArrowUp") || keys.has("KeyW");
  const down = keys.has("ArrowDown") || keys.has("KeyS");
  const jump = keys.has("Space");
  const ladder = onLadder();
  player.climb = ladder && (up || down);

  player.vx += (right - left) * 0.74;
  player.vx *= 0.82;
  if (Math.abs(player.vx) > 0.1) player.face = Math.sign(player.vx);

  if (player.climb) {
    player.vy = (down - up) * 3.1;
    player.vx *= 0.9;
  } else {
    player.vy += gravity;
  }

  if ((jump || up) && player.grounded && !player.climb) {
    player.vy = -13.4;
    player.grounded = false;
    beep(330, 0.06, "triangle");
  }

  player.x += player.vx;
  collide("x");
  player.y += player.vy;
  player.grounded = false;
  collide("y");
}

function collide(axis) {
  platforms.forEach(p => {
    if (!rects(player, p)) return;
    if (axis === "x") {
      if (player.vx > 0) player.x = p.x - player.w;
      if (player.vx < 0) player.x = p.x + p.w;
      player.vx = 0;
    } else {
      if (player.vy > 0) {
        player.y = p.y - player.h;
        player.grounded = true;
      }
      if (player.vy < 0) player.y = p.y + p.h;
      player.vy = 0;
    }
  });
}

function updateEnemies() {
  enemies.forEach(e => {
    e.bob += 0.08;
    const chase = Math.abs(player.y - e.y) < 80 && power <= 0;
    if (chase) e.vx += Math.sign(player.x - e.x) * 0.035;
    e.vx = Math.max(-2.5 - level * 0.22, Math.min(2.5 + level * 0.22, e.vx));
    e.x += e.vx;
    if (e.x < e.left || e.x + e.w > e.right) {
      e.vx *= -1;
      e.x = Math.max(e.left, Math.min(e.x, e.right - e.w));
    }
    e.scared = power;
    if (rects(player, e)) {
      if (power > 0) {
        score += 220;
        burst(e.x + 16, e.y + 12, e.color);
        e.x = (e.left + e.right) / 2;
        e.vx *= -1.25;
        beep(620, 0.09, "sawtooth");
      } else {
        hurt();
      }
    }
  });
}

function hurt() {
  lives -= 1;
  cameraShake = 16;
  beep(90, 0.18, "sawtooth");
  syncHud();
  if (lives <= 0) end("Caught in the vault");
  resetPlayer();
}

function collect() {
  pellets = pellets.filter(p => {
    const hit = Math.hypot(player.x + 15 - p.x, player.y + 16 - p.y) < 22;
    if (hit) {
      score += 10;
      if (score % 80 === 0) beep(420 + (score % 300), 0.035, "sine");
      burst(p.x, p.y, "#f2ca52", 4);
    }
    return !hit;
  });
  orbs = orbs.filter(o => {
    const hit = Math.hypot(player.x + 15 - o.x, player.y + 16 - o.y) < 28;
    if (hit) {
      score += 60;
      power = 520;
      cameraShake = 8;
      beep(180, 0.08, "triangle");
      beep(360, 0.1, "triangle");
    }
    return !hit;
  });
  if (pellets.length === 0 && orbs.length === 0) {
    level += 1;
    score += 500;
    resetPlayer();
    buildLevel();
  }
}

function burst(x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    sparks.push({ x, y, vx: (Math.random() - 0.5) * 5, vy: (Math.random() - 0.8) * 5, life: 24, color });
  }
}

function updateSparks() {
  sparks.forEach(s => {
    s.x += s.vx;
    s.y += s.vy;
    s.vy += 0.18;
    s.life -= 1;
  });
  sparks = sparks.filter(s => s.life > 0);
}

function end(title) {
  running = false;
  msg.querySelector("h1").textContent = title;
  msg.querySelector("p").textContent = `Final score: ${score}. Press Start to raid the maze again.`;
  startBtn.textContent = "Restart";
  msg.classList.remove("hidden");
}

function update() {
  if (!running) return;
  movePlayer();
  updateEnemies();
  collect();
  updateSparks();
  power = Math.max(0, power - 1);
  cameraShake = Math.max(0, cameraShake - 1);
  if (player.y > H + 90) hurt();
  syncHud();
}

function drawPlatform(p) {
  if (p.h > 35) {
    ctx.fillStyle = "#1f2724";
    ctx.fillRect(p.x, p.y, p.w, p.h);
    return;
  }
  ctx.fillStyle = "#273530";
  ctx.fillRect(p.x, p.y, p.w, p.h);
  ctx.fillStyle = "#f2ca52";
  ctx.fillRect(p.x, p.y, p.w, 4);
  for (let x = p.x + 10; x < p.x + p.w; x += 28) {
    ctx.fillStyle = "rgba(246,242,232,0.12)";
    ctx.fillRect(x, p.y + 7, 12, 3);
  }
}

function draw() {
  ctx.save();
  const shakeX = (Math.random() - 0.5) * cameraShake;
  const shakeY = (Math.random() - 0.5) * cameraShake;
  ctx.translate(shakeX, shakeY);
  ctx.clearRect(-20, -20, W + 40, H + 40);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#111414");
  bg.addColorStop(1, "#171f1c");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = "rgba(242,202,82,0.09)";
  ctx.lineWidth = 1;
  for (let x = 54; x < W; x += 54) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }

  ladders.forEach(l => {
    ctx.fillStyle = "#32433d";
    ctx.fillRect(l.x, l.y, 5, l.h);
    ctx.fillRect(l.x + l.w - 5, l.y, 5, l.h);
    ctx.fillStyle = "#5e7068";
    for (let y = l.y + 8; y < l.y + l.h; y += 22) ctx.fillRect(l.x, y, l.w, 4);
  });
  platforms.forEach(drawPlatform);

  pellets.forEach(p => {
    p.t += 0.08;
    ctx.fillStyle = "#f2ca52";
    ctx.beginPath();
    ctx.arc(p.x, p.y + Math.sin(p.t) * 1.5, p.r, 0, Math.PI * 2);
    ctx.fill();
  });
  orbs.forEach(o => {
    ctx.fillStyle = "#f6f2e8";
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.r + Math.sin(Date.now() / 120) * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#21c7b7";
    ctx.lineWidth = 3;
    ctx.stroke();
  });

  enemies.forEach(drawGhost);
  drawPlayer();
  sparks.forEach(s => {
    ctx.globalAlpha = s.life / 24;
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x, s.y, 4, 4);
    ctx.globalAlpha = 1;
  });
  if (power > 0) {
    ctx.fillStyle = "rgba(33,199,183,0.16)";
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

function drawPlayer() {
  const x = player.x;
  const y = player.y;
  const mouth = running ? Math.abs(Math.sin(Date.now() / 70)) * 0.65 : 0.2;
  ctx.fillStyle = "#f2ca52";
  ctx.beginPath();
  if (player.face >= 0) {
    ctx.moveTo(x + 16, y + 17);
    ctx.arc(x + 16, y + 17, 18, mouth, Math.PI * 2 - mouth);
  } else {
    ctx.moveTo(x + 14, y + 17);
    ctx.arc(x + 14, y + 17, 18, Math.PI + mouth, Math.PI - mouth);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#111414";
  ctx.beginPath();
  ctx.arc(x + (player.face >= 0 ? 18 : 11), y + 8, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawGhost(e) {
  const scared = power > 0;
  const y = e.y + Math.sin(e.bob) * 3;
  ctx.fillStyle = scared ? "#d8ded9" : e.color;
  ctx.beginPath();
  ctx.arc(e.x + 16, y + 13, 16, Math.PI, 0);
  ctx.lineTo(e.x + 32, y + 30);
  for (let i = 0; i < 4; i++) {
    ctx.lineTo(e.x + 28 - i * 8, y + 24 + (i % 2) * 6);
  }
  ctx.lineTo(e.x, y + 30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#111414";
  ctx.beginPath();
  ctx.arc(e.x + 10, y + 13, 3, 0, Math.PI * 2);
  ctx.arc(e.x + 22, y + 13, 3, 0, Math.PI * 2);
  ctx.fill();
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener("keydown", e => {
  keys.add(e.code);
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
  if (e.code === "KeyR") startGame();
});
window.addEventListener("keyup", e => keys.delete(e.code));
startBtn.addEventListener("click", startGame);
muteBtn.addEventListener("click", () => {
  muted = !muted;
  muteBtn.textContent = muted ? "Muted" : "Sound";
});

buildLevel();
syncHud();
loop();
