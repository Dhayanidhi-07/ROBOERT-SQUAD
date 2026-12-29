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
  const squadControls = document.getElementById("squadControls");
  const robotInfoPanel = document.getElementById("robotInfoPanel");
  const robotInfoName = document.getElementById("robotInfoName");
  const robotInfoHp = document.getElementById("robotInfoHp");
  const robotInfoAbility = document.getElementById("robotInfoAbility");

  const LEVELS = [
    { id: 1, code: "01", name: "ORBITAL DOCK", difficulty: "NORMAL", speed: 220, color: "#00f0ff" },
    { id: 2, code: "02", name: "NEON CORE", difficulty: "ELEVATED", speed: 290, color: "#9d4edd" },
    { id: 3, code: "03", name: "VOID REACTOR", difficulty: "HARD", speed: 360, color: "#ff2a85" },
    { id: 4, code: "04", name: "HYPERION GATE", difficulty: "EXTREME", speed: 440, color: "#00ff9d" },
  ];

  const state = {
    screen: "menu", // "menu" | "levels" | "playing"
    selectedLevelIndex: 0,
    selectedRobotIndex: 0,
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

  const { AttackerRobot, DefenderRobot, SupportRobot } = window.RobotSquad;
  const squad = [
    new AttackerRobot(0, 0),
    new DefenderRobot(0, 0),
    new SupportRobot(0, 0),
  ];

  function layoutSquad() {
    const cy = state.height * 0.54;
    const spacing = Math.min(220, state.width * 0.28);
    const cx = state.width * 0.5;
    squad.forEach((robot, i) => {
      const targetX = cx + (i - 1) * spacing;
      robot.homeX = targetX;
      robot.homeY = cy;
      if (robot.state !== "walking") {
        robot.x = targetX;
      }
      robot.y = cy;
    });
  }
  function getCurrentLevel() {
    return LEVELS[state.selectedLevelIndex];
  }

  function setScreen(screen) {
    state.screen = screen;
    mainMenu.classList.toggle("hidden", screen !== "menu");
    levelMenu.classList.toggle("hidden", screen !== "levels");
    hud.classList.toggle("hidden", screen !== "playing");
    squadControls.classList.toggle("hidden", screen !== "playing");
    robotInfoPanel.classList.toggle("hidden", screen !== "playing");
  }

  function updateRobotInfo() {
    const robot = squad[state.selectedRobotIndex];
    if (!robot) return;
    robotInfoName.textContent = `[${robot.role}] ${robot.name}`;
    robotInfoName.style.color = robot.accentColor;
    robotInfoHp.textContent = `HP: ${robot.hp} / ${robot.maxHp}`;
    robotInfoAbility.textContent = robot.ability;
  }

  function selectRobot(index) {
    if (index < 0 || index >= squad.length) return;
    state.selectedRobotIndex = index;
    updateRobotInfo();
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
    layoutSquad();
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

    squad.forEach((robot) => robot.update(dt, { width, height }));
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

    if (state.screen === "playing") {
      squad.forEach((robot, index) => robot.draw(ctx, index === state.selectedRobotIndex));
    }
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

  squadControls.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-anim]");
    if (!btn) return;
    const anim = btn.dataset.anim;
    const robot = squad[state.selectedRobotIndex];
    if (!robot) return;

    if (anim === "damage") {
      robot.takeDamage(28);
      updateRobotInfo();
    } else if (anim === "attacking") {
      robot.setState("attacking", 0.55);
    } else {
      robot.setState(anim);
    }
  });

  // Click on canvas to select a robot
  canvas.addEventListener("click", (e) => {
    if (state.screen !== "playing") return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    squad.forEach((robot, index) => {
      const dx = clickX - robot.x;
      const dy = clickY - robot.y;
      if (Math.hypot(dx, dy) <= 55) {
        selectRobot(index);
      }
    });
  });

  // Keyboard shortcuts for robot selection (1, 2, 3, ArrowLeft, ArrowRight)
  window.addEventListener("keydown", (e) => {
    if (state.screen !== "playing") return;
    if (e.key === "1") selectRobot(0);
    else if (e.key === "2") selectRobot(1);
    else if (e.key === "3") selectRobot(2);
    else if (e.key === "ArrowLeft") selectRobot((state.selectedRobotIndex + squad.length - 1) % squad.length);
    else if (e.key === "ArrowRight") selectRobot((state.selectedRobotIndex + 1) % squad.length);
  });

  // Initialize
  selectLevel(0);
  selectRobot(0);
  resizeCanvas();
  setScreen("menu");
  window.requestAnimationFrame(gameLoop);
})();
