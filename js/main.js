(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas ? canvas.getContext("2d") : null;
  if (!canvas || !ctx) {
    throw new Error("Failed to initialize #gameCanvas 2D context.");
  }

  // UI Elements
  const mainMenu = document.getElementById("mainMenu");
  const levelMenu = document.getElementById("levelMenu");
  const hud = document.getElementById("hud");
  const hudLevelName = document.getElementById("hudLevelName");
  const hudFps = document.getElementById("hudFps");
  const selectedLevelLabel = document.getElementById("selectedLevelLabel");
  const levelGrid = document.getElementById("levelGrid");

  const btnPlay = document.getElementById("btnPlay");
  const btnLevels = document.getElementById("btnLevels");
  const btnCloseLevels = document.getElementById("btnCloseLevels");
  const btnBackToMenu = document.getElementById("btnBackToMenu");

  const LEVELS = [
    { id: 1, code: "01", name: "ORBITAL DOCK", difficulty: "NORMAL", speed: 220, color: "#00f0ff" },
    { id: 2, code: "02", name: "NEON CORE", difficulty: "ELEVATED", speed: 290, color: "#9d4edd" },
    { id: 3, code: "03", name: "VOID REACTOR", difficulty: "HARD", speed: 360, color: "#ff2a85" },
    { id: 4, code: "04", name: "HYPERION GATE", difficulty: "EXTREME", speed: 440, color: "#00ff9d" },
  ];

  const state = {
    screen: "menu", // "menu" | "levels" | "playing"
    selectedLevelIndex: 0,
    width: 0,
    height: 0,
    dpr: 1,
    lastTime: 0,
    fps: 0,
    entity: {
      x: 150,
      y: 150,
      vx: 220,
      vy: 170,
      radius: 26,
    },
  };

  function getCurrentLevel() {
    return LEVELS[state.selectedLevelIndex];
  }

  function setScreen(screen) {
    state.screen = screen;
    mainMenu.classList.toggle("hidden", screen !== "menu");
    levelMenu.classList.toggle("hidden", screen !== "levels");
    hud.classList.toggle("hidden", screen !== "playing");
  }

  function selectLevel(index) {
    state.selectedLevelIndex = index;
    const level = getCurrentLevel();
    const label = `${level.code} // ${level.name}`;

    selectedLevelLabel.textContent = label;
    hudLevelName.textContent = label;

    // Apply level speed while preserving direction
    const dirX = Math.sign(state.entity.vx) || 1;
    const dirY = Math.sign(state.entity.vy) || 1;
    state.entity.vx = dirX * level.speed;
    state.entity.vy = dirY * (level.speed * 0.78);

    renderLevelCards();
  }

  function renderLevelCards() {
    levelGrid.innerHTML = "";
    LEVELS.forEach((level, index) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "level-card" + (index === state.selectedLevelIndex ? " is-selected" : "");
      card.setAttribute("role", "listitem");
      card.innerHTML = `
        <span class="level-card__num">SECTOR ${level.code}</span>
        <span class="level-card__name">${level.name}</span>
        <span class="level-card__meta">THREAT: ${level.difficulty}</span>
      `;
      card.addEventListener("click", () => {
        selectLevel(index);
        setScreen("playing");
      });
      levelGrid.appendChild(card);
    });
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.width = rect.width;
    state.height = rect.height;

    canvas.width = Math.floor(state.width * state.dpr);
    canvas.height = Math.floor(state.height * state.dpr);
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    const { entity } = state;
    entity.x = Math.min(Math.max(entity.x, entity.radius), Math.max(entity.radius, state.width - entity.radius));
    entity.y = Math.min(Math.max(entity.y, entity.radius), Math.max(entity.radius, state.height - entity.radius));
  }

  function update(dt) {
    const { entity, width, height } = state;
    entity.x += entity.vx * dt;
    entity.y += entity.vy * dt;

    if (entity.x - entity.radius < 0) {
      entity.x = entity.radius;
      entity.vx *= -1;
    } else if (entity.x + entity.radius > width) {
      entity.x = width - entity.radius;
      entity.vx *= -1;
    }

    if (entity.y - entity.radius < 0) {
      entity.y = entity.radius;
      entity.vy *= -1;
    } else if (entity.y + entity.radius > height) {
      entity.y = height - entity.radius;
      entity.vy *= -1;
    }
  }

  function render() {
    const { width, height, entity } = state;
    const level = getCurrentLevel();

    ctx.clearRect(0, 0, width, height);

    // Subtle sci-fi grid
    ctx.strokeStyle = "rgba(0, 240, 255, 0.05)";
    ctx.lineWidth = 1;
    const gridSize = 48;
    ctx.beginPath();
    for (let x = 0; x <= width; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Glowing core entity
    ctx.save();
    ctx.shadowColor = level.color;
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.arc(entity.x, entity.y, entity.radius, 0, Math.PI * 2);
    ctx.fillStyle = level.color;
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(entity.x, entity.y, entity.radius * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
  }

  function gameLoop(timestamp) {
    if (!state.lastTime) {
      state.lastTime = timestamp;
    }

    const rawDt = (timestamp - state.lastTime) / 1000;
    const dt = Math.min(rawDt, 0.1);
    state.lastTime = timestamp;

    if (rawDt > 0) {
      state.fps = Math.round(1 / rawDt);
      if (state.screen === "playing") {
        hudFps.textContent = `FPS: ${state.fps}`;
      }
    }

    update(dt);
    render();

    window.requestAnimationFrame(gameLoop);
  }

  // Event Listeners
  btnPlay.addEventListener("click", () => setScreen("playing"));
  btnLevels.addEventListener("click", () => setScreen("levels"));
  btnCloseLevels.addEventListener("click", () => setScreen("menu"));
  btnBackToMenu.addEventListener("click", () => setScreen("menu"));
  window.addEventListener("resize", resizeCanvas);

  // Initialize
  selectLevel(0);
  resizeCanvas();
  setScreen("menu");
  window.requestAnimationFrame(gameLoop);
})();
