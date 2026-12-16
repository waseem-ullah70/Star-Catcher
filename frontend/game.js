
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const levelEl = document.getElementById("level");
const livesEl = document.getElementById("lives");

const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const startBtn = document.getElementById("startBtn");
const overlayHint = document.getElementById("overlayHint");
const pauseBtn = document.getElementById("pauseBtn");

let score = 0;
let best = Number(localStorage.getItem("starCatcherBest")) || 0;
let lives = 3;
let level = 1;

let running = false;
let paused = false;
let animationId;

let objects = [];
let particles = [];
let backgroundStars = [];
let fireballs = [];

let difficulty = "normal";
let difficultySpeed = 1;

let shieldUntil = 0;
let magnetUntil = 0;
let doubleUntil = 0;

let boss = null;
let lastBossLevel = 0;
let frameCount = 0;
// Visual effects
let screenShake = 0;
let levelFlash = 0;
let bossFlash = 0;
let previousLevel = 1;

let handConnected = false;
let handDetected = false;

const player = {
    x: canvas.width / 2,
    y: canvas.height - 55,
    width: 110,
    height: 19,
    targetX: canvas.width / 2
};

// -------------------- INTERFACE UPGRADES --------------------

const style = document.createElement("style");

style.textContent = `
.powerup-status {
    color: #65ffff;
    text-align: center;
    font-size: 13px;
    font-weight: bold;
    margin: 5px;
}
.hand-status {
    position: absolute;
    right: 12px;
    top: 12px;
    z-index: 10;
    background: #171d36;
    color: #ffcc66;
    padding: 9px 14px;
    border-radius: 20px;
    font-size: 12px;
    font-weight: bold;
    border: 1px solid #39436a;
}
.sound-toggle {
    background: #172345;
    color: white;
    border: 1px solid #53658c;
    padding: 8px 12px;
    border-radius: 9px;
    cursor: pointer;
    margin: 5px;
}
.difficulty-select {
    background: #172345;
    color: white;
    padding: 9px;
    border: 1px solid #53658c;
    border-radius: 8px;
    margin: 8px;
}
`;

document.head.appendChild(style);

const handStatus = document.createElement("div");
handStatus.className = "hand-status";
handStatus.textContent = "● CONNECTING";
canvas.parentElement.style.position = "relative";
canvas.parentElement.appendChild(handStatus);

const powerStatus = document.createElement("div");
powerStatus.className = "powerup-status";
canvas.parentElement.appendChild(powerStatus);

const soundButton = document.createElement("button");
soundButton.className = "sound-toggle";
soundButton.textContent = "🔊 SOUND ON";
pauseBtn.parentElement.appendChild(soundButton);

// Difficulty selection
const difficultySelect = document.createElement("select");
difficultySelect.className = "difficulty-select";
difficultySelect.innerHTML = `
    <option value="easy">Easy Mode</option>
    <option value="normal" selected>Normal Mode</option>
    <option value="hard">Hard Mode</option>
`;

overlayText.after(difficultySelect);

// -------------------- SOUND SYSTEM --------------------

let soundEnabled = true;
let audioContext = null;

function playSound(frequency, duration = 0.12, type = "sine") {
    if (!soundEnabled) return;

    try {
        audioContext ??= new (
            window.AudioContext || window.webkitAudioContext
        )();

        if (audioContext.state === "suspended") {
            audioContext.resume();
        }

        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();

        oscillator.type = type;
        oscillator.frequency.value = frequency;

        gain.gain.setValueAtTime(0.12, audioContext.currentTime);
        gain.gain.exponentialRampToValueAtTime(
            0.001,
            audioContext.currentTime + duration
        );

        oscillator.connect(gain);
        gain.connect(audioContext.destination);

        oscillator.start();
        oscillator.stop(audioContext.currentTime + duration);
    } catch (error) {
        console.log("Audio unavailable:", error);
    }
}

soundButton.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    soundButton.textContent = soundEnabled
        ? "🔊 SOUND ON"
        : "🔇 SOUND OFF";

    if (soundEnabled) playSound(600);
});

// -------------------- HAND TRACKING --------------------

const socket = new WebSocket("ws://127.0.0.1:8000/ws");

socket.onopen = () => {
    handConnected = true;
    handStatus.textContent = "● CAMERA CONNECTED";
    handStatus.style.color = "#65ffff";
};

socket.onmessage = (event) => {
    const data = JSON.parse(event.data);

    handDetected = data.detected;

    if (data.detected) {
        handStatus.textContent = "● HAND DETECTED";
        handStatus.style.color = "#65ff9b";

        const sensitivity = 1.4;
        let adjustedX = 0.5 + (data.x - 0.5) * sensitivity;

        adjustedX = Math.max(0, Math.min(1, adjustedX));
        player.targetX = adjustedX * canvas.width;
    } else {
        handStatus.textContent = "● SHOW YOUR HAND";
        handStatus.style.color = "#ffcc66";
    }
};

socket.onclose = () => {
    handConnected = false;
    handDetected = false;
    handStatus.textContent = "● CAMERA DISCONNECTED";
    handStatus.style.color = "#ff5555";
};

socket.onerror = () => {
    handStatus.textContent = "● CONNECTION ERROR";
    handStatus.style.color = "#ff5555";
};

// Mouse fallback
canvas.addEventListener("mousemove", (e) => {
    if (handConnected) return;

    const rect = canvas.getBoundingClientRect();
    player.targetX =
        (e.clientX - rect.left) * canvas.width / rect.width;
});

canvas.addEventListener("touchmove", (e) => {
    e.preventDefault();
    if (handConnected) return;

    const rect = canvas.getBoundingClientRect();
    player.targetX =
        (e.touches[0].clientX - rect.left) * canvas.width / rect.width;
}, { passive: false });

// -------------------- BACKGROUND --------------------

for (let i = 0; i < 110; i++) {
    backgroundStars.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        size: Math.random() * 2 + 0.5,
        speed: Math.random() * 0.8 + 0.2
    });
}

function drawBackground() {
    const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
    bg.addColorStop(0, "#080d25");
    bg.addColorStop(1, "#15143b");

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    backgroundStars.forEach(s => {
        s.y += s.speed;

        if (s.y > canvas.height) {
            s.y = 0;
            s.x = Math.random() * canvas.width;
        }

        ctx.fillStyle = "rgba(255,255,255,0.7)";
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
    });
}

// -------------------- PLAYER --------------------

function drawPlayer() {
    ctx.save();

    ctx.shadowBlur = 25;
    ctx.shadowColor = "#00e5ff";

    const gradient = ctx.createLinearGradient(
        player.x - player.width / 2,
        0,
        player.x + player.width / 2,
        0
    );

    gradient.addColorStop(0, "#0077ff");
    gradient.addColorStop(0.5, "#65ffff");
    gradient.addColorStop(1, "#0077ff");

    ctx.fillStyle = gradient;

    ctx.beginPath();
    ctx.roundRect(
        player.x - player.width / 2,
        player.y,
        player.width,
        player.height,
        10
    );
    ctx.fill();

    if (Date.now() < shieldUntil) {
        ctx.strokeStyle = "#55ffff";
        ctx.lineWidth = 4;
        ctx.shadowColor = "#55ffff";
        ctx.beginPath();
        ctx.ellipse(player.x, player.y + 9, 75, 38, 0, 0, Math.PI * 2);
        ctx.stroke();
    }

    ctx.restore();
}

// -------------------- GEMS AND MONSTERS --------------------

function drawGem(o) {
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.rotate(o.rotation);

    ctx.shadowBlur = 25;
    ctx.shadowColor = o.color;
    ctx.fillStyle = o.color;

    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(12, 0);
    ctx.lineTo(0, 15);
    ctx.lineTo(-12, 0);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

function drawMonster(o) {
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.rotate(Math.sin(o.rotation) * 0.12);

    ctx.shadowBlur = 25;
    ctx.shadowColor = "#ff1744";

    ctx.fillStyle = "#a50028";

    for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;

        ctx.beginPath();
        ctx.moveTo(
            Math.cos(angle) * 20,
            Math.sin(angle) * 20
        );
        ctx.lineTo(
            Math.cos(angle) * 34,
            Math.sin(angle) * 34
        );
        ctx.lineTo(
            Math.cos(angle + 0.5) * 20,
            Math.sin(angle + 0.5) * 20
        );
        ctx.fill();
    }

    ctx.fillStyle = "#ff244d";
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = "white";

    ctx.beginPath();
    ctx.ellipse(-9, -5, 6, 8, 0, 0, Math.PI * 2);
    ctx.ellipse(9, -5, 6, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#18000b";
    ctx.beginPath();
    ctx.arc(-8, -4, 3, 0, Math.PI * 2);
    ctx.arc(8, -4, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#510016";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-16, -15);
    ctx.lineTo(-5, -10);
    ctx.moveTo(16, -15);
    ctx.lineTo(5, -10);
    ctx.stroke();

    ctx.restore();
}

// -------------------- POWER-UPS --------------------

function spawnPowerup() {
    const types = ["shield", "magnet", "double"];

    objects.push({
        type: "powerup",
        power: types[Math.floor(Math.random() * types.length)],
        x: Math.random() * (canvas.width - 70) + 35,
        y: -30,
        size: 17,
        speed: 2 + level * 0.2,
        rotation: 0
    });
}

function drawPowerup(o) {
    const icons = {
        shield: "🛡️",
        magnet: "🧲",
        double: "⭐"
    };

    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.rotate(Math.sin(o.rotation) * 0.2);

    ctx.shadowBlur = 22;
    ctx.shadowColor = "#00e5ff";
    ctx.font = "30px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(icons[o.power], 0, 0);

    ctx.restore();
}

function activatePowerup(type) {
    const now = Date.now();

    if (type === "shield") shieldUntil = now + 10000;
    if (type === "magnet") magnetUntil = now + 10000;
    if (type === "double") doubleUntil = now + 10000;

    playSound(850, 0.3, "sine");
}

// -------------------- BOSS MONSTER --------------------

function spawnBoss() {
    boss = {
        x: canvas.width / 2,
        y: 105,
        direction: 1,
        health: 8,
        maxHealth: 8,
        attackTimer: 0
    };

    fireballs = [];
    playSound(100, 0.6, "sawtooth");
}

function drawBoss() {
    if (!boss) return;

    ctx.save();
    ctx.translate(boss.x, boss.y);

    ctx.shadowBlur = 35;
    ctx.shadowColor = "#ff003c";

    // Boss body
    ctx.fillStyle = "#6d073b";
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.fill();

    // Spikes
    ctx.fillStyle = "#ff1744";

    for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 6;

        ctx.beginPath();
        ctx.moveTo(
            Math.cos(angle) * 38,
            Math.sin(angle) * 38
        );
        ctx.lineTo(
            Math.cos(angle) * 65,
            Math.sin(angle) * 65
        );
        ctx.lineTo(
            Math.cos(angle + 0.3) * 38,
            Math.sin(angle + 0.3) * 38
        );
        ctx.fill();
    }

    // Eyes
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffff00";
    ctx.beginPath();
    ctx.arc(-17, -10, 9, 0, Math.PI * 2);
    ctx.arc(17, -10, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#220000";
    ctx.beginPath();
    ctx.arc(-17, -10, 4, 0, Math.PI * 2);
    ctx.arc(17, -10, 4, 0, Math.PI * 2);
    ctx.fill();

    // Mouth
    ctx.fillStyle = "#15000a";
    ctx.fillRect(-20, 17, 40, 12);

    ctx.restore();

    // Boss health bar
    const barWidth = 220;
    const barX = canvas.width / 2 - barWidth / 2;

    ctx.fillStyle = "#333";
    ctx.fillRect(barX, 20, barWidth, 13);

    ctx.fillStyle = "#ff1744";
    ctx.fillRect(
        barX,
        20,
        barWidth * (boss.health / boss.maxHealth),
        13
    );

    ctx.fillStyle = "white";
    ctx.font = "13px Arial";
    ctx.textAlign = "center";
    ctx.fillText("BOSS HEALTH", canvas.width / 2, 15);
}

function updateBoss() {
    if (!boss) return;

    boss.x += boss.direction * 2.5 * difficultySpeed;

    if (boss.x > canvas.width - 75 || boss.x < 75) {
        boss.direction *= -1;
    }

    boss.attackTimer++;

    if (boss.attackTimer > 65) {
        boss.attackTimer = 0;

        fireballs.push({
            x: boss.x,
            y: boss.y + 35,
            speed: 4 * difficultySpeed,
            size: 11
        });
    }

    fireballs.forEach(f => {
        f.y += f.speed;

        if (Math.abs(f.x - player.x) < player.width / 2 + f.size &&
            Math.abs(f.y - player.y) < player.height / 2 + f.size) {

            if (Date.now() < shieldUntil) {
                shieldUntil = 0;
                createParticles(f.x, f.y, "#00e5ff");
            } else {
                lives--;
                
                createParticles(f.x, f.y, "#ff1744");
            }

            f.remove = true;
            playSound(120, 0.25, "sawtooth");
        }

        if (f.y > canvas.height + 20) f.remove = true;
    });

    fireballs = fireballs.filter(f => !f.remove);

    fireballs.forEach(f => {
        ctx.save();
        ctx.shadowBlur = 20;
        ctx.shadowColor = "#ff3300";
        ctx.fillStyle = "#ff3300";
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    });
}

function hitBoss() {
    if (!boss) return;

    boss.health--;
    playSound(300, 0.15, "square");

    if (boss.health <= 0) {
        createParticles(boss.x, boss.y, "#ffcc00");
        score += 100;
        boss = null;
        fireballs = [];
        playSound(900, 0.5, "sine");
    }
}

// -------------------- OBJECTS --------------------

function spawnObject() {
    const roll = Math.random();

    if (roll < 0.035) {
        spawnPowerup();
        return;
    }

    const dangerous = roll < 0.40;

    objects.push({
        x: Math.random() * (canvas.width - 70) + 35,
        y: -35,
        speed: (dangerous ? 2.8 : 2.2) *
            difficultySpeed + level * 0.25,
        type: dangerous ? "monster" : "gem",
        color: ["#ffd700", "#00e5ff", "#c77dff", "#7dff9b"][
            Math.floor(Math.random() * 4)
        ],
        rotation: 0,
        size: dangerous ? 25 : 15
    });
}

// -------------------- PARTICLES --------------------

function createParticles(x, y, color) {
    for (let i = 0; i < 18; i++) {
        particles.push({
            x,
            y,
            vx: (Math.random() - 0.5) * 7,
            vy: (Math.random() - 0.5) * 7,
            life: 35,
            color
        });
    }
}

function updateParticles() {
    particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.life--;

        ctx.globalAlpha = Math.max(0, p.life / 35);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
    });

    ctx.globalAlpha = 1;
    particles = particles.filter(p => p.life > 0);
}

// -------------------- COLLISIONS --------------------

function checkCollision(o) {
    const radius = Date.now() < magnetUntil && o.type === "gem"
        ? 45
        : 0;

    return (
        Math.abs(o.x - player.x) <
            player.width / 2 + o.size + radius &&
        Math.abs(o.y - player.y) <
            player.height / 2 + o.size + radius
    );
}

function updateObjects() {
    objects.forEach(o => {
        o.y += o.speed;
        o.rotation += 0.04;

        // Magnet attracts gems
        if (o.type === "gem" && Date.now() < magnetUntil) {
            if (Math.abs(o.x - player.x) < 220) {
                o.x += (player.x - o.x) * 0.035;
            }
        }

        if (checkCollision(o)) {
            if (o.type === "gem") {
                const points = Date.now() < doubleUntil ? 20 : 10;
                score += points;

                createParticles(o.x, o.y, o.color);
                hitBoss();
                playSound(650, 0.12);
            }

            else if (o.type === "powerup") {
                activatePowerup(o.power);
                createParticles(o.x, o.y, "#00e5ff");
            }

            else if (o.type === "monster") {
                if (Date.now() < shieldUntil) {
                    shieldUntil = 0;
                    createParticles(o.x, o.y, "#00e5ff");
                } else {
                    lives--;
                    createParticles(o.x, o.y, "#ff1744");
                    playSound(130, 0.25, "sawtooth");
                }
            }

            o.remove = true;
        }

        if (o.y > canvas.height + 40) {
            o.remove = true;
        }
    });

    objects = objects.filter(o => !o.remove);
}

// -------------------- HUD --------------------

function updateHUD() {
    scoreEl.textContent = score;
    bestEl.textContent = best;
    levelEl.textContent = level;
    livesEl.textContent = "❤️".repeat(Math.max(0, lives));

    const active = [];

    if (Date.now() < shieldUntil) active.push("🛡️ SHIELD");
    if (Date.now() < magnetUntil) active.push("🧲 MAGNET");
    if (Date.now() < doubleUntil) active.push("⭐ DOUBLE POINTS");

    powerStatus.textContent = active.length
        ? "ACTIVE: " + active.join("  |  ")
        : "Catch power-ups to gain special abilities!";
}

// -------------------- GAME LOOP --------------------

function updateGame() {
    frameCount++;

    player.x += (player.targetX - player.x) * 0.30;

    player.x = Math.max(
        player.width / 2,
        Math.min(canvas.width - player.width / 2, player.x)
    );

    if (Math.random() < (0.025 + level * 0.003) * difficultySpeed) {
        spawnObject();
    }

    level = Math.floor(score / 100) + 1;

    // Boss appears at levels 5, 10, 15, etc.
    if (level >= 5 && level % 5 === 0 &&
        level > lastBossLevel && !boss) {

        lastBossLevel = level;
        spawnBoss();
    }

    updateObjects();
    updateBoss();

    if (score > best) {
        best = score;
        localStorage.setItem("starCatcherBest", best);
    }

    updateHUD();

    if (lives <= 0) endGame();
}

function drawGame() {
    drawBackground();

    objects.forEach(o => {
        if (o.type === "gem") drawGem(o);
        if (o.type === "monster") drawMonster(o);
        if (o.type === "powerup") drawPowerup(o);
    });

    drawBoss();
    updateBossEffects();
    drawPlayer();
    updateParticles();
}

function updateBossEffects() {
    // Visual warning while a boss is alive
    if (boss && frameCount % 80 < 40) {
        ctx.fillStyle = "#ff3355";
        ctx.font = "bold 18px Arial";
        ctx.textAlign = "center";
        ctx.fillText("⚠ BOSS ATTACK ⚠", canvas.width / 2, 55);
    }
}

function gameLoop() {
    if (!running || paused) return;

    updateGame();
    drawGame();

    if (running && !paused) {
        animationId = requestAnimationFrame(gameLoop);
    }
}

// -------------------- MENU AND GAME STATES --------------------

function showMenu() {
    running = false;
    paused = false;
    cancelAnimationFrame(animationId);

    overlay.classList.remove("hidden");

    overlayTitle.textContent = "STAR CATCHER";
    overlayText.textContent =
        "Catch the gems. Collect power-ups. Defeat the galaxy monsters!";

    startBtn.textContent = "START MISSION";
    overlayHint.textContent =
        "Move your hand left and right to control your catcher.";

    difficultySelect.style.display = "inline-block";
    pauseBtn.disabled = true;

    drawBackground();
    drawPlayer();
}

function startGame() {
    cancelAnimationFrame(animationId);

    difficulty = difficultySelect.value;

    difficultySpeed = {
        easy: 0.8,
        normal: 1,
        hard: 1.35
    }[difficulty];

    score = 0;
    lives = 3;
    level = 1;

    objects = [];
    particles = [];
    fireballs = [];

    boss = null;
    lastBossLevel = 0;

    shieldUntil = 0;
    magnetUntil = 0;
    doubleUntil = 0;

    frameCount = 0;

    player.x = canvas.width / 2;
    player.targetX = canvas.width / 2;

    running = true;
    paused = false;

    overlay.classList.add("hidden");
    difficultySelect.style.display = "none";

    pauseBtn.disabled = false;
    pauseBtn.textContent = "PAUSE";

    updateHUD();
    playSound(550, 0.25);

    gameLoop();
}

function endGame() {
    running = false;
    cancelAnimationFrame(animationId);

    playSound(100, 0.7, "sawtooth");

    overlay.classList.remove("hidden");

    overlayTitle.textContent = "MISSION FAILED!";
    overlayText.textContent =
        `You scored ${score} points. Best score: ${best}`;

    startBtn.textContent = "PLAY AGAIN";
    overlayHint.textContent = "The galaxy needs you. Try again!";

    difficultySelect.style.display = "inline-block";
    pauseBtn.disabled = true;
}

function togglePause() {
    if (!running) return;

    paused = !paused;

    if (paused) {
        cancelAnimationFrame(animationId);

        overlay.classList.remove("hidden");
        overlayTitle.textContent = "GAME PAUSED";
        overlayText.textContent = "Your mission is waiting!";
        startBtn.textContent = "RESUME GAME";
        overlayHint.textContent = "Continue your mission.";
        difficultySelect.style.display = "none";

        pauseBtn.textContent = "RESUME";
    } else {
        overlay.classList.add("hidden");
        pauseBtn.textContent = "PAUSE";
        gameLoop();
    }
}

// -------------------- BUTTONS --------------------

startBtn.addEventListener("click", () => {
    if (running && paused) {
        togglePause();
    } else {
        startGame();
    }
});

pauseBtn.addEventListener("click", togglePause);

// Initial menu
bestEl.textContent = best;
showMenu();
