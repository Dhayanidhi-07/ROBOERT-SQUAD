(() => {
  "use strict";

  /** @type {HTMLCanvasElement | null} */
  const canvas = document.getElementById("gameCanvas");
  if (!canvas) {
    throw new Error("Could not find #gameCanvas element.");
  }

  /** @type {CanvasRenderingContext2D | null} */
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize 2D rendering context.");
  }

  const state = {
    width: 0,
    height: 0,
    dpr: 1,
    lastTime: 0,
    fps: 0,
    entity: {
      x: 120,
      y: 120,
      vx: 220,
      vy: 170,
      radius: 28,
    },
  };

  /**
   * Resize the canvas to match its CSS display size and devicePixelRatio.
   */
  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.width = rect.width;
    state.height = rect.height;

    canvas.width = Math.floor(state.width * state.dpr);
    canvas.height = Math.floor(state.height * state.dpr);

    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    // Keep entity inside bounds after resize
    const { entity } = state;
    entity.x = Math.min(Math.max(entity.x, entity.radius), Math.max(entity.radius, state.width - entity.radius));
    entity.y = Math.min(Math.max(entity.y, entity.radius), Math.max(entity.radius, state.height - entity.radius));
  }

  /**
   * Update game state for the current frame.
   * @param {number} dt - Delta time in seconds.
   */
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

  /**
   * Render the current frame to the canvas.
   */
  function render() {
    const { width, height, entity, fps } = state;

    ctx.clearRect(0, 0, width, height);

    // Subtle background grid
    ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
    ctx.lineWidth = 1;
    const gridSize = 40;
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

    // Demo entity
    ctx.beginPath();
    ctx.arc(entity.x, entity.y, entity.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#58a6ff";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#79c0ff";
    ctx.stroke();

    // HUD
    ctx.fillStyle = "#c9d1d9";
    ctx.font = "14px system-ui, -apple-system, sans-serif";
    ctx.fillText(`FPS: ${fps} | ${Math.round(width)}x${Math.round(height)}`, 16, 28);
  }

  /**
   * Main game loop driven by requestAnimationFrame.
   * @param {number} timestamp
   */
  function gameLoop(timestamp) {
    if (!state.lastTime) {
      state.lastTime = timestamp;
    }

    const rawDt = (timestamp - state.lastTime) / 1000;
    const dt = Math.min(rawDt, 0.1); // Clamp dt to prevent large jumps on tab switch
    state.lastTime = timestamp;

    if (rawDt > 0) {
      state.fps = Math.round(1 / rawDt);
    }

    update(dt);
    render();

    window.requestAnimationFrame(gameLoop);
  }

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
  window.requestAnimationFrame(gameLoop);
})();
