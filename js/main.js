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
  const hudTimer = document.getElementById("hudTimer");
  const hudScore = document.getElementById("hudScore");
  const hudObjective = document.getElementById("hudObjective");
  const victoryMenu = document.getElementById("victoryMenu");
  const victoryStats = document.getElementById("victoryStats");
  const btnNextLevel = document.getElementById("btnNextLevel");
  const btnVictoryMenu = document.getElementById("btnVictoryMenu");
  const defeatMenu = document.getElementById("defeatMenu");
  const defeatStats = document.getElementById("defeatStats");
  const btnRetryLevel = document.getElementById("btnRetryLevel");
  const btnDefeatMenu = document.getElementById("btnDefeatMenu");
  const briefingMenu = document.getElementById("briefingMenu");
  const briefingTag = document.getElementById("briefingTag");
  const briefingTitle = document.getElementById("briefingTitle");
  const briefingObjectives = document.getElementById("briefingObjectives");
  const btnStartMission = document.getElementById("btnStartMission");
  const btnBriefingBack = document.getElementById("btnBriefingBack");
  const selectedLevelLabel = document.getElementById("selectedLevelLabel");
  const levelGrid = document.getElementById("levelGrid");

  const btnPlay = document.getElementById("btnPlay");
  const btnLevels = document.getElementById("btnLevels");
  const btnCloseLevels = document.getElementById("btnCloseLevels");
  const btnBackToMenu = document.getElementById("btnBackToMenu");
  const squadControls = document.getElementById("squadControls");
  const btnControlMode = document.getElementById("btnControlMode");
  const robotInfoPanel = document.getElementById("robotInfoPanel");
  const robotInfoName = document.getElementById("robotInfoName");
  const robotInfoHp = document.getElementById("robotInfoHp");
  const robotInfoAbility = document.getElementById("robotInfoAbility");
  const abilityStatusText = document.getElementById("abilityStatusText");
  const abilityCooldownBar = document.getElementById("abilityCooldownBar");
  const btnUseAbility = document.getElementById("btnUseAbility");
  const tutorialPanel = document.getElementById("tutorialPanel");
  const tutorialList = document.getElementById("tutorialList");

  const LEVELS = [
    { id: 0, code: "00", name: "TRAINING GROUND", difficulty: "TUTORIAL", speed: 180, color: "#00ff9d", targetKills: 0 },
    { id: 1, code: "01", name: "ORBITAL DOCK", difficulty: "NORMAL", speed: 220, color: "#00f0ff", targetKills: 5 },
    { id: 2, code: "02", name: "NEON CORE", difficulty: "ELEVATED", speed: 290, color: "#9d4edd", targetKills: 7, timeLimit: 60 },
    { id: 3, code: "03", name: "VOID REACTOR", difficulty: "HARD", speed: 360, color: "#ff2a85", targetKills: 9 },
    { id: 4, code: "04", name: "HYPERION GATE", difficulty: "EXTREME", speed: 440, color: "#00ff9d", targetKills: 12 },
  ];

  const state = {
    screen: "menu", // "menu" | "levels" | "briefing" | "playing" | "victory" | "defeat"
    selectedLevelIndex: 0,
    unlockedLevelIndex: 1, // 00 (Tutorial) and 01 (Level 1) unlocked initially
    selectedRobotIndex: 0,
    controlMode: "individual", // "individual" | "squad"
    formation: "spread", // "offensive" | "defensive" | "spread"
    score: 0,
    enemiesDefeated: 0,
    timeRemaining: 0,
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

  const input = {
    keys: new Set(),
  };

  const { ScoutDrone, AssaultMech, HeavyJuggernaut } = window.EnemySquad;

  /** @type {Array<Object>} */
  let enemies = [];

  const tutorialState = {
    select: false,
    move: false,
    ability: false,
    defeat: false,
  };

  function completeTutorialStep(step) {
    if (getCurrentLevel().difficulty !== "TUTORIAL" || tutorialState[step]) return;
    tutorialState[step] = true;
    const item = tutorialList.querySelector(`[data-step="${step}"]`);
    if (item) item.classList.add("is-done");
  }

  function spawnEnemies() {
    const w = state.width || 800;
    const h = state.height || 600;
    const level = getCurrentLevel();

    if (level.difficulty === "TUTORIAL") {
      // Low-hazard training drones
      const d1 = new ScoutDrone(w * 0.35, h * 0.24);
      const d2 = new ScoutDrone(w * 0.65, h * 0.24);
      [d1, d2].forEach((d) => {
        d.name = "TRAINING DRONE";
        d.attack = 4;
        d.fireRate = 3.5;
        d.maxHp = 45;
        d.hp = 45;
      });
      enemies = [d1, d2];
      return;
    }

    if (level.id >= 2) {
      // Challenging Level 2+ encounter
      enemies = [
        new ScoutDrone(w * 0.22, h * 0.2),
        new AssaultMech(w * 0.45, h * 0.24),
        new AssaultMech(w * 0.68, h * 0.24),
        new HeavyJuggernaut(w * 0.84, h * 0.22),
      ];
      return;
    }

    enemies = [
      new ScoutDrone(w * 0.28, h * 0.22),
      new AssaultMech(w * 0.55, h * 0.26),
      new HeavyJuggernaut(w * 0.78, h * 0.24),
    ];
  }

  function spawnDestructionEffect(x, y, color) {
    effects.push({
      type: "explosion",
      x,
      y,
      color,
      maxRadius: 75,
      life: 0.45,
      maxLife: 0.45,
    });
  }
  let obstacles = [];
  /** @type {Array<Object>} */
  let effects = [];
  /** @type {Array<Object>} */
  let projectiles = [];

  function layoutObstacles() {
    const w = state.width;
    const h = state.height;
    const level = getCurrentLevel();

    obstacles = [
      { x: w * 0.22 - 35, y: h * 0.32 - 22, w: 70, h: 44, shifting: false },
      { x: w * 0.78 - 35, y: h * 0.32 - 22, w: 70, h: 44, shifting: false },
      { x: w * 0.5 - 45, y: h * 0.74 - 20, w: 90, h: 40, shifting: false },
    ];

    if (level.id >= 2) {
      // Shifting platforms / energy barriers for Level 2+
      obstacles.push(
        {
          baseX: w * 0.5 - 55,
          baseY: h * 0.45 - 16,
          x: w * 0.5 - 55,
          y: h * 0.45 - 16,
          w: 110,
          h: 32,
          shifting: true,
          ampX: Math.min(140, w * 0.18),
          ampY: 0,
          speed: 1.4,
          phase: 0,
        },
        {
          baseX: w * 0.34 - 20,
          baseY: h * 0.55 - 40,
          x: w * 0.34 - 20,
          y: h * 0.55 - 40,
          w: 36,
          h: 80,
          shifting: true,
          ampX: 0,
          ampY: Math.min(70, h * 0.1),
          speed: 1.8,
          phase: Math.PI * 0.5,
        }
      );
    }
  }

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
  const FORMATIONS = {
    offensive: [
      { dx: 65, dy: 0 },     // Attacker in front
      { dx: -45, dy: -55 },  // Defender flank
      { dx: -45, dy: 55 },   // Support flank
    ],
    defensive: [
      { dx: -55, dy: -55 },  // Attacker protected
      { dx: 65, dy: 0 },     // Defender in front
      { dx: -55, dy: 55 },   // Support protected
    ],
    spread: [
      { dx: -115, dy: 0 },
      { dx: 0, dy: -45 },
      { dx: 115, dy: 0 },
    ],
  };

  function applyFormation(anchorX, anchorY) {
    const offsets = FORMATIONS[state.formation] || FORMATIONS.spread;
    squad.forEach((robot, i) => {
      robot.targetPos = {
        x: anchorX + offsets[i].dx,
        y: anchorY + offsets[i].dy,
      };
    });
  }

  function resolveSquadCollisions() {
    const minDist = 74;
    for (let i = 0; i < squad.length; i++) {
      for (let j = i + 1; j < squad.length; j++) {
        const a = squad[i];
        const b = squad[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.001 && dist < minDist) {
          const push = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
          a.clampToBounds({ width: state.width, height: state.height });
          b.clampToBounds({ width: state.width, height: state.height });
        }
      }
    }
  }

  function updateFormationButtons() {
    squadControls.querySelectorAll("[data-formation]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.formation === state.formation);
    });
    btnControlMode.textContent = `MODE: ${state.controlMode.toUpperCase()}`;
    btnControlMode.classList.toggle("is-active", state.controlMode === "squad");
  }

  function getCurrentLevel() {
    return LEVELS[state.selectedLevelIndex];
  }

  function setScreen(screen) {
    state.screen = screen;
    mainMenu.classList.toggle("hidden", screen !== "menu");
    levelMenu.classList.toggle("hidden", screen !== "levels");
    briefingMenu.classList.toggle("hidden", screen !== "briefing");
    victoryMenu.classList.toggle("hidden", screen !== "victory");
    defeatMenu.classList.toggle("hidden", screen !== "defeat");
    hud.classList.toggle("hidden", screen !== "playing");
    squadControls.classList.toggle("hidden", screen !== "playing");
    robotInfoPanel.classList.toggle("hidden", screen !== "playing");
    tutorialPanel.classList.toggle(
      "hidden",
      screen !== "playing" || getCurrentLevel().difficulty !== "TUTORIAL"
    );
  }

  function updateScoreHud() {
    const level = getCurrentLevel();
    hudScore.textContent = `SCORE: ${state.score}`;
    hudObjective.textContent =
      level.targetKills > 0 ? `OBJ: ${state.enemiesDefeated} / ${level.targetKills}` : "TRAINING";
  }

  function handleEnemyDefeated(enemy) {
    const points = enemy.type === "HEAVY" ? 250 : enemy.type === "ASSAULT" ? 150 : 100;
    state.score += points;
    state.enemiesDefeated += 1;
    updateScoreHud();
    completeTutorialStep("defeat");
    spawnDestructionEffect(enemy.x, enemy.y, enemy.accentColor);

    const level = getCurrentLevel();
    if (level.targetKills > 0 && state.enemiesDefeated >= level.targetKills) {
      if (state.selectedLevelIndex + 1 > state.unlockedLevelIndex && state.selectedLevelIndex + 1 < LEVELS.length) {
        state.unlockedLevelIndex = state.selectedLevelIndex + 1;
        renderLevelCards();
      }
      victoryStats.textContent = `SCORE: ${state.score} // ENEMIES DEFEATED: ${state.enemiesDefeated}`;
      setScreen("victory");
    }
  }

  function showBriefing() {
    const level = getCurrentLevel();
    briefingTag.textContent = `SECTOR ${level.code} // ${level.difficulty}`;
    briefingTitle.textContent = level.name;
    const objText =
      level.targetKills > 0
        ? `OBJECTIVE: DEFEAT ${level.targetKills} ENEMIES${level.timeLimit ? ` IN ${level.timeLimit}S` : ""}`
        : "OBJECTIVE: COMPLETE TRAINING CHECKLIST";
    briefingObjectives.textContent = objText;
    setScreen("briefing");
  }

  function updateRobotInfo() {
    const robot = squad[state.selectedRobotIndex];
    if (!robot) return;
    robotInfoName.textContent = `[${robot.role}] ${robot.name}`;
    robotInfoName.style.color = robot.accentColor;
    robotInfoHp.textContent = `HP: ${robot.hp} / ${robot.maxHp}`;
    robotInfoAbility.textContent = robot.ability;

    if (robot.canUseAbility()) {
      abilityStatusText.textContent = "ABILITY READY";
      abilityStatusText.classList.remove("is-cooling");
      abilityCooldownBar.style.width = "100%";
      abilityCooldownBar.style.background = robot.accentColor;
      btnUseAbility.disabled = false;
    } else {
      abilityStatusText.textContent = `COOLDOWN: ${robot.cooldownRemaining.toFixed(1)}s`;
      abilityStatusText.classList.add("is-cooling");
      const pct = ((robot.cooldownDuration - robot.cooldownRemaining) / robot.cooldownDuration) * 100;
      abilityCooldownBar.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      abilityCooldownBar.style.background = "#ffb703";
      btnUseAbility.disabled = true;
    }
  }

  function selectRobot(index) {
    if (index < 0 || index >= squad.length) return;
    state.selectedRobotIndex = index;
    completeTutorialStep("select");
    updateRobotInfo();
  }

  function selectLevel(index) {
    state.selectedLevelIndex = index;
    const level = getCurrentLevel();
    const label = `${level.code} // ${level.name}`;

    selectedLevelLabel.textContent = label;
    hudLevelName.textContent = label;
    state.enemiesDefeated = 0;
    state.timeRemaining = level.timeLimit || 0;
    hudTimer.classList.toggle("hidden", !level.timeLimit);
    hudTimer.classList.remove("hud-timer--warning");
    if (level.timeLimit) {
      hudTimer.textContent = `TIME: ${Math.ceil(state.timeRemaining)}s`;
    }
    projectiles = [];
    layoutObstacles();
    spawnEnemies();
    updateScoreHud();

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
      const isLocked = index > state.unlockedLevelIndex;
      const card = document.createElement("button");
      card.type = "button";
      card.disabled = isLocked;
      card.className =
        "level-card" +
        (index === state.selectedLevelIndex ? " is-selected" : "") +
        (isLocked ? " is-locked" : "");
      card.setAttribute("role", "listitem");
      card.innerHTML = `
        <span class="level-card__num">SECTOR ${level.code}</span>
        <span class="level-card__name">${level.name}</span>
        <span class="level-card__meta">${isLocked ? "LOCKED // CLEAR PREVIOUS" : `THREAT: ${level.difficulty}`}</span>
      `;
      if (!isLocked) {
        card.addEventListener("click", () => {
          selectLevel(index);
          showBriefing();
        });
      }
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
    layoutObstacles();
    layoutSquad();
    if (enemies.length === 0) {
      spawnEnemies();
    }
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

    // Animate shifting platforms/barriers
    const nowSec = state.lastTime / 1000;
    obstacles.forEach((obs) => {
      if (obs.shifting) {
        obs.x = obs.baseX + Math.sin(nowSec * obs.speed + obs.phase) * obs.ampX;
        obs.y = obs.baseY + Math.cos(nowSec * obs.speed + obs.phase) * obs.ampY;
      }
    });

    squad.forEach((robot, index) => {
      const receivesInput =
        state.screen === "playing" &&
        (state.controlMode === "squad" || index === state.selectedRobotIndex);
      robot.update(
        dt,
        { width, height },
        obstacles,
        receivesInput ? input : null
      );
    });

    effects = effects.filter((fx) => {
      fx.life -= dt;
      return fx.life > 0;
    });

    if (state.screen === "playing") {
      const level = getCurrentLevel();
      if (level.timeLimit > 0) {
        state.timeRemaining = Math.max(0, state.timeRemaining - dt);
        hudTimer.textContent = `TIME: ${Math.ceil(state.timeRemaining)}s`;
        hudTimer.classList.toggle("hud-timer--warning", state.timeRemaining <= 10);

        if (state.timeRemaining <= 0) {
          if (state.enemiesDefeated >= level.targetKills) {
            victoryStats.textContent = `SCORE: ${state.score} // ENEMIES DEFEATED: ${state.enemiesDefeated}`;
            setScreen("victory");
          } else {
            defeatStats.textContent = `DEFEATED: ${state.enemiesDefeated} / ${level.targetKills} // SCORE: ${state.score}`;
            setScreen("defeat");
          }
          return;
        }
      }

      if (input.keys.size > 0 || squad.some((r) => r.targetPos !== null)) {
        completeTutorialStep("move");
      }
      resolveSquadCollisions();
      enemies.forEach((enemy) => enemy.update(dt, squad, { width, height }, projectiles));

      // Update projectiles & check collisions
      const activeProjectiles = [];
      for (const proj of projectiles) {
        proj.x += proj.vx * dt;
        proj.y += proj.vy * dt;

        // Bounds check
        if (proj.x < 0 || proj.x > width || proj.y < 0 || proj.y > height) {
          continue;
        }

        // Obstacle collision
        const hitObstacle = obstacles.some(
          (obs) => proj.x >= obs.x && proj.x <= obs.x + obs.w && proj.y >= obs.y && proj.y <= obs.y + obs.h
        );
        if (hitObstacle) {
          effects.push({ type: "pulse", x: proj.x, y: proj.y, color: proj.color, maxRadius: 14, life: 0.2, maxLife: 0.2 });
          continue;
        }

        let hitTarget = false;
        if (proj.owner === "player") {
          for (const enemy of enemies) {
            if (!enemy.destroyed && Math.hypot(enemy.x - proj.x, enemy.y - proj.y) <= enemy.radius + proj.radius) {
              const destroyed = enemy.takeDamage(proj.damage);
              effects.push({ type: "pulse", x: proj.x, y: proj.y, color: proj.color, maxRadius: 18, life: 0.22, maxLife: 0.22 });
              if (destroyed) {
                handleEnemyDefeated(enemy);
              }
              hitTarget = true;
              break;
            }
          }
        } else if (proj.owner === "enemy") {
          for (const ally of squad) {
            if (Math.hypot(ally.x - proj.x, ally.y - proj.y) <= ally.radius + proj.radius) {
              ally.takeDamage(proj.damage);
              effects.push({ type: "pulse", x: proj.x, y: proj.y, color: proj.color, maxRadius: 18, life: 0.22, maxLife: 0.22 });
              hitTarget = true;
              break;
            }
          }
        }

        if (!hitTarget) {
          activeProjectiles.push(proj);
        }
      }
      projectiles = activeProjectiles;

      enemies = enemies.filter((enemy) => !enemy.destroyed);
      if (enemies.length === 0) {
        spawnEnemies();
      }
      updateRobotInfo();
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

    if (state.screen === "playing") {
      // Draw arena obstacles
      obstacles.forEach((obs) => {
        ctx.save();
        ctx.fillStyle = "rgba(15, 25, 48, 0.9)";
        ctx.strokeStyle = "rgba(0, 240, 255, 0.55)";
        ctx.shadowColor = "rgba(0, 240, 255, 0.35)";
        ctx.shadowBlur = 12;
        ctx.lineWidth = 2;
        ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
        ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
        ctx.restore();
      });

      // Draw click-to-move target marker for selected robot
      const selected = squad[state.selectedRobotIndex];
      if (selected && selected.targetPos) {
        ctx.save();
        ctx.strokeStyle = selected.accentColor;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(selected.targetPos.x, selected.targetPos.y, 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      squad.forEach((robot, index) => robot.draw(ctx, index === state.selectedRobotIndex));
      enemies.forEach((enemy) => enemy.draw(ctx));

      // Draw projectiles
      projectiles.forEach((proj) => {
        ctx.save();
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = proj.color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = proj.color;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      });

      // Draw active ability visual effects
      effects.forEach((fx) => {
        const progress = 1 - fx.life / fx.maxLife;
        ctx.save();
        ctx.globalAlpha = Math.max(0, fx.life / fx.maxLife);
        ctx.strokeStyle = fx.color;
        ctx.fillStyle = fx.color;
        ctx.shadowColor = fx.color;
        ctx.shadowBlur = 20;

        if (fx.type === "beam") {
          const beamLen = 280;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(fx.x, fx.y - 8);
          ctx.lineTo(fx.x + fx.dir * beamLen, fx.y - 8);
          ctx.moveTo(fx.x, fx.y + 8);
          ctx.lineTo(fx.x + fx.dir * beamLen, fx.y + 8);
          ctx.stroke();
        } else if (fx.type === "pulse") {
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(fx.x, fx.y, 24 + fx.maxRadius * progress, 0, Math.PI * 2);
          ctx.stroke();
        } else if (fx.type === "explosion") {
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(fx.x, fx.y, 10 + fx.maxRadius * progress, 0, Math.PI * 2);
          ctx.stroke();
          for (let i = 0; i < 6; i++) {
            const ang = (Math.PI * 2 * i) / 6 + progress * 2;
            const dist = fx.maxRadius * progress;
            ctx.fillRect(fx.x + Math.cos(ang) * dist - 3, fx.y + Math.sin(ang) * dist - 3, 6, 6);
          }
        }
        ctx.restore();
      });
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
  btnPlay.addEventListener("click", () => {
    selectLevel(state.selectedLevelIndex);
    showBriefing();
  });
  btnStartMission.addEventListener("click", () => setScreen("playing"));
  btnBriefingBack.addEventListener("click", () => setScreen("menu"));
  btnLevels.addEventListener("click", () => setScreen("levels"));
  btnCloseLevels.addEventListener("click", () => setScreen("menu"));
  btnBackToMenu.addEventListener("click", () => setScreen("menu"));
  btnVictoryMenu.addEventListener("click", () => setScreen("menu"));
  btnDefeatMenu.addEventListener("click", () => setScreen("menu"));
  btnRetryLevel.addEventListener("click", () => {
    selectLevel(state.selectedLevelIndex);
    setScreen("playing");
  });
  btnNextLevel.addEventListener("click", () => {
    const nextIdx = Math.min(LEVELS.length - 1, state.selectedLevelIndex + 1);
    selectLevel(nextIdx);
    showBriefing();
  });
  window.addEventListener("resize", resizeCanvas);

  function fireProjectileFor(robot) {
    if (!robot) return;
    robot.setState("attacking", 0.3);
    projectiles.push({
      x: robot.x + robot.facing * 32,
      y: robot.y,
      vx: robot.facing * 420,
      vy: 0,
      radius: 6,
      damage: robot.attack,
      owner: "player",
      color: robot.accentColor,
    });
  }

  function firePlayerProjectile() {
    if (state.controlMode === "squad") {
      squad.forEach((robot) => fireProjectileFor(robot));
    } else {
      fireProjectileFor(squad[state.selectedRobotIndex]);
    }
  }

  btnControlMode.addEventListener("click", () => {
    state.controlMode = state.controlMode === "individual" ? "squad" : "individual";
    updateFormationButtons();
  });

  squadControls.addEventListener("click", (e) => {
    const formBtn = e.target.closest("[data-formation]");
    if (formBtn) {
      state.formation = formBtn.dataset.formation;
      state.controlMode = "squad";
      const selected = squad[state.selectedRobotIndex] || squad[0];
      applyFormation(selected.x, selected.y);
      updateFormationButtons();
      return;
    }

    const btn = e.target.closest("[data-anim]");
    if (!btn) return;
    const anim = btn.dataset.anim;
    const targets = state.controlMode === "squad" ? squad : [squad[state.selectedRobotIndex]];

    targets.forEach((robot) => {
      if (!robot) return;
      if (anim === "damage") {
        robot.takeDamage(28);
      } else if (anim === "attacking") {
        fireProjectileFor(robot);
      } else {
        robot.setState(anim);
      }
    });
    updateRobotInfo();
  });

  // Click on canvas to select a robot, or move the selected robot
  canvas.addEventListener("click", (e) => {
    if (state.screen !== "playing") return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    let clickedRobotIndex = -1;
    // Animate shifting platforms/barriers
    const nowSec = state.lastTime / 1000;
    obstacles.forEach((obs) => {
      if (obs.shifting) {
        obs.x = obs.baseX + Math.sin(nowSec * obs.speed + obs.phase) * obs.ampX;
        obs.y = obs.baseY + Math.cos(nowSec * obs.speed + obs.phase) * obs.ampY;
      }
    });

    squad.forEach((robot, index) => {
      const dx = clickX - robot.x;
      const dy = clickY - robot.y;
      if (Math.hypot(dx, dy) <= 50) {
        clickedRobotIndex = index;
      }
    });

    if (clickedRobotIndex !== -1) {
      selectRobot(clickedRobotIndex);
    } else if (state.controlMode === "squad") {
      applyFormation(clickX, clickY);
    } else {
      const selected = squad[state.selectedRobotIndex];
      if (selected) {
        selected.targetPos = { x: clickX, y: clickY };
      }
    }
  });

  function triggerSelectedAbility() {
    const robot = squad[state.selectedRobotIndex];
    if (robot && robot.useAbility(squad, effects)) {
      completeTutorialStep("ability");
      if (robot.role === "ATTACKER") {
        enemies.forEach((enemy) => {
          const dx = enemy.x - robot.x;
          const dy = Math.abs(enemy.y - robot.y);
          if (dx * robot.facing > 0 && Math.abs(dx) <= 300 && dy <= 48) {
            const destroyed = enemy.takeDamage(Math.round(robot.attack * 1.5));
            if (destroyed) {
              handleEnemyDefeated(enemy);
            }
          }
        });
      }
      updateRobotInfo();
    }
  }

  btnUseAbility.addEventListener("click", triggerSelectedAbility);

  // Keyboard shortcuts for robot selection (1, 2, 3), ability (Space), and movement (WASD / Arrow keys)
  window.addEventListener("keydown", (e) => {
    if (state.screen !== "playing") return;
    const key = e.key.toLowerCase();
    if (key === "1") selectRobot(0);
    else if (key === "2") selectRobot(1);
    else if (key === "3") selectRobot(2);
    else if (e.code === "Space") {
      e.preventDefault();
      triggerSelectedAbility();
    } else if (key === "f") {
      firePlayerProjectile();
    } else if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
      input.keys.add(key);
    }
  });

  window.addEventListener("keyup", (e) => {
    input.keys.delete(e.key.toLowerCase());
  });

  // Initialize
  selectLevel(0);
  selectRobot(0);
  updateFormationButtons();
  resizeCanvas();
  setScreen("menu");
  window.requestAnimationFrame(gameLoop);
})();
