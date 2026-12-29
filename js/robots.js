(() => {
  "use strict";

  /**
   * Base reusable Robot class with individual stats and animation states:
   * "idle" | "walking" | "attacking" | "damage"
   */
  class Robot {
    /**
     * @param {Object} config
     * @param {string} config.name
     * @param {"ATTACKER" | "DEFENDER" | "SUPPORT"} config.role
     * @param {number} config.x
     * @param {number} config.y
     * @param {number} config.maxHp
     * @param {number} config.attack
     * @param {number} config.defense
     * @param {number} config.speed
     * @param {string} config.color
     * @param {string} config.accentColor
     */
    constructor(config) {
      this.name = config.name;
      this.role = config.role;
      this.x = config.x;
      this.y = config.y;
      this.homeX = config.x;
      this.homeY = config.y;

      // Individual stats
      this.maxHp = config.maxHp;
      this.hp = config.maxHp;
      this.attack = config.attack;
      this.defense = config.defense;
      this.speed = config.speed;
      this.ability = config.ability || "Standard Protocol";
      this.cooldownDuration = config.cooldownDuration || 4;
      this.cooldownRemaining = 0;
      this.shieldTimer = 0;

      // Visuals
      this.color = config.color;
      this.accentColor = config.accentColor;

      // Animation & movement state
      this.state = "idle";
      this.animTime = 0;
      this.stateTimer = 0;
      this.walkDir = 1;
      this.facing = 1; // 1 = right, -1 = left
      this.radius = 34;
      this.targetPos = null;
    }

    /**
     * Switch animation state. Optional duration reverts to "idle" when finished.
     * @param {"idle" | "walking" | "attacking" | "damage"} newState
     * @param {number} [duration=0]
     */
    setState(newState, duration = 0) {
      this.state = newState;
      this.stateTimer = duration;
      if (newState === "idle") {
        this.x = this.homeX;
      }
    }

    /**
     * Apply damage reduced by defense and trigger damage animation.
     * @param {number} rawDamage
     */
    takeDamage(rawDamage) {
      const shieldMult = this.shieldTimer > 0 ? 0.5 : 1;
      const mitigated = Math.max(1, Math.round((rawDamage - this.defense * 0.4) * shieldMult));
      this.hp = Math.max(0, this.hp - mitigated);
      this.setState("damage", 0.45);
      if (this.hp === 0) {
        this.hp = this.maxHp; // Auto-reset for continuous demo
      }
    }

    canUseAbility() {
      return this.cooldownRemaining <= 0;
    }

    /**
     * Trigger the robot's unique special ability.
     * @param {Robot[]} squad
     * @param {Array} effects
     * @returns {boolean}
     */
    useAbility(squad, effects) {
      if (!this.canUseAbility()) return false;
      this.cooldownRemaining = this.cooldownDuration;
      this.setState("attacking", 0.55);
      return true;
    }

    /**
     * Update animation timers, keyboard/mouse movement, and collisions.
     * @param {number} dt
     * @param {{ width: number, height: number }} bounds
     * @param {Array<{ x: number, y: number, w: number, h: number }>} [obstacles=[]]
     * @param {{ keys: Set<string> } | null} [input=null]
     */
    update(dt, bounds, obstacles = [], input = null) {
      this.animTime += dt;
      if (this.cooldownRemaining > 0) {
        this.cooldownRemaining = Math.max(0, this.cooldownRemaining - dt);
      }
      if (this.shieldTimer > 0) {
        this.shieldTimer = Math.max(0, this.shieldTimer - dt);
      }

      if (this.stateTimer > 0) {
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.setState("idle");
        }
      }

      let moveX = 0;
      let moveY = 0;

      if (input && this.state !== "damage" && this.state !== "attacking") {
        const { keys } = input;
        if (keys.has("w") || keys.has("arrowup")) moveY -= 1;
        if (keys.has("s") || keys.has("arrowdown")) moveY += 1;
        if (keys.has("a") || keys.has("arrowleft")) moveX -= 1;
        if (keys.has("d") || keys.has("arrowright")) moveX += 1;

        if (moveX !== 0 || moveY !== 0) {
          this.targetPos = null; // Keyboard overrides mouse target
          const len = Math.hypot(moveX, moveY);
          moveX /= len;
          moveY /= len;
        } else if (this.targetPos) {
          const dx = this.targetPos.x - this.x;
          const dy = this.targetPos.y - this.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 6) {
            moveX = dx / dist;
            moveY = dy / dist;
          } else {
            this.targetPos = null;
          }
        }

        if (moveX !== 0 || moveY !== 0) {
          this.x += moveX * this.speed * dt;
          this.y += moveY * this.speed * dt;
          if (Math.abs(moveX) > 0.05) {
            this.facing = moveX < 0 ? -1 : 1;
          }
          if (this.state !== "walking") {
            this.state = "walking";
          }
        } else if (this.state === "walking") {
          this.state = "idle";
        }
      }

      this.clampToBounds(bounds);
      this.resolveObstacles(obstacles);
      this.clampToBounds(bounds);
    }

    clampToBounds(bounds) {
      const padX = this.radius + 8;
      const padTop = 80;
      const padBottom = 85;
      this.x = Math.min(Math.max(this.x, padX), Math.max(padX, bounds.width - padX));
      this.y = Math.min(Math.max(this.y, padTop), Math.max(padTop, bounds.height - padBottom));
    }

    resolveObstacles(obstacles) {
      for (const obs of obstacles) {
        const closestX = Math.max(obs.x, Math.min(this.x, obs.x + obs.w));
        const closestY = Math.max(obs.y, Math.min(this.y, obs.y + obs.h));
        const dx = this.x - closestX;
        const dy = this.y - closestY;
        const distSq = dx * dx + dy * dy;

        if (distSq < this.radius * this.radius) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const overlap = this.radius - dist;
            this.x += (dx / dist) * overlap;
            this.y += (dy / dist) * overlap;
          } else {
            this.y = obs.y - this.radius;
          }
        }
      }
    }

    /**
     * Compute per-frame animation offsets for idle, walking, attacking, and damage.
     */
    getAnimOffsets() {
      let offsetX = 0;
      let offsetY = Math.sin(this.animTime * 3) * 3; // Idle hover/bob
      let tilt = 0;
      let isHit = false;

      if (this.state === "walking") {
        offsetY = Math.abs(Math.sin(this.animTime * 10)) * -6;
        tilt = Math.sin(this.animTime * 10) * 0.06;
      } else if (this.state === "attacking") {
        offsetX = Math.sin(this.animTime * 24) * 10 + 12;
        tilt = 0.08;
      } else if (this.state === "damage") {
        offsetX = (Math.random() - 0.5) * 10;
        offsetY = (Math.random() - 0.5) * 6;
        isHit = true;
      }

      return { offsetX, offsetY, tilt, isHit };
    }

    /**
     * Draw robot body (overridden by subclasses) + shared HUD/HP bar.
     * @param {CanvasRenderingContext2D} ctx
     * @param {boolean} [isSelected=false]
     */
    draw(ctx, isSelected = false) {
      const { offsetX, offsetY, tilt, isHit } = this.getAnimOffsets();

      if (isSelected) {
        this.drawSelectionHighlight(ctx);
      }

      ctx.save();
      ctx.translate(this.x + offsetX, this.y + offsetY);
      ctx.rotate(tilt * this.facing);
      ctx.scale(this.facing, 1);

      // Glow aura
      ctx.shadowColor = isHit ? "#ff3b3b" : this.accentColor;
      ctx.shadowBlur = isHit ? 26 : isSelected ? 24 : 16;

      this.drawChassis(ctx, isHit);
      ctx.restore();

      // Draw HP bar & role label above robot
      this.drawStatusHud(ctx);

      // Active shield aura
      if (this.shieldTimer > 0) {
        ctx.save();
        ctx.strokeStyle = "#00f0ff";
        ctx.shadowColor = "#00f0ff";
        ctx.shadowBlur = 18;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius + 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawSelectionHighlight(ctx) {
      const pulse = 1 + Math.sin(this.animTime * 5) * 0.06;
      const rx = 46 * pulse;
      const ry = 14 * pulse;

      ctx.save();
      ctx.strokeStyle = this.accentColor;
      ctx.shadowColor = this.accentColor;
      ctx.shadowBlur = 16;
      ctx.lineWidth = 2.5;

      // Glowing ground ring
      ctx.beginPath();
      ctx.ellipse(this.x, this.y + 40, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Corner brackets
      const b = 52;
      const len = 10;
      ctx.beginPath();
      // Top-left
      ctx.moveTo(this.x - b, this.y - b + len);
      ctx.lineTo(this.x - b, this.y - b);
      ctx.lineTo(this.x - b + len, this.y - b);
      // Top-right
      ctx.moveTo(this.x + b - len, this.y - b);
      ctx.lineTo(this.x + b, this.y - b);
      ctx.lineTo(this.x + b, this.y - b + len);
      ctx.stroke();
      ctx.restore();
    }

    /**
     * Override in subclasses for unique robot appearances.
     * @param {CanvasRenderingContext2D} ctx
     * @param {boolean} isHit
     */
    drawChassis(ctx, isHit) {
      ctx.fillStyle = isHit ? "#ff4d4d" : this.color;
      ctx.fillRect(-24, -24, 48, 48);
    }

    drawStatusHud(ctx) {
      const barW = 84;
      const barH = 7;
      const bx = this.x - barW / 2;
      const by = this.y - 68;

      // Role & Name
      ctx.fillStyle = this.accentColor;
      ctx.font = "bold 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`[${this.role}] ${this.name}`, this.x, by - 8);

      // HP Bar background
      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      ctx.fillRect(bx, by, barW, barH);

      // HP Bar fill
      const ratio = this.hp / this.maxHp;
      ctx.fillStyle = ratio > 0.35 ? this.accentColor : "#ff4d4d";
      ctx.fillRect(bx, by, barW * ratio, barH);

      // Stats summary below
      ctx.fillStyle = "#8b9bb4";
      ctx.font = "10px system-ui, sans-serif";
      ctx.fillText(`ATK ${this.attack} | DEF ${this.defense} | SPD ${this.speed}`, this.x, this.y + 62);
    }
  }

  /**
   * 1. ATTACKER: Sleek angular chassis with twin laser cannons
   */
  class AttackerRobot extends Robot {
    constructor(x, y) {
      super({
        name: "VANGUARD-X",
        role: "ATTACKER",
        x,
        y,
        maxHp: 110,
        attack: 34,
        defense: 12,
        speed: 180,
        ability: "Plasma Overdrive — High-damage twin laser burst",
        cooldownDuration: 3.5,
        color: "#2b1224",
        accentColor: "#ff2a85",
      });
    }

    useAbility(squad, effects) {
      if (!super.useAbility(squad, effects)) return false;
      effects.push({
        type: "beam",
        x: this.x + this.facing * 24,
        y: this.y,
        dir: this.facing,
        color: this.accentColor,
        life: 0.35,
        maxLife: 0.35,
      });
      return true;
    }

    drawChassis(ctx, isHit) {
      const primary = isHit ? "#ff5555" : this.color;
      const accent = isHit ? "#ffffff" : this.accentColor;

      // Twin cannons
      ctx.fillStyle = "#1a1f36";
      ctx.fillRect(-34, -10, 12, 22);
      ctx.fillRect(22, -10, 12, 22);

      // Attacking laser flash
      if (this.state === "attacking") {
        ctx.fillStyle = accent;
        ctx.fillRect(-32, -26, 6, 16);
        ctx.fillRect(26, -26, 6, 16);
      }

      // Angular body
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.lineTo(24, -6);
      ctx.lineTo(18, 28);
      ctx.lineTo(-18, 28);
      ctx.lineTo(-24, -6);
      ctx.closePath();
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = accent;
      ctx.stroke();

      // Visor
      ctx.fillStyle = accent;
      ctx.fillRect(-12, -12, 24, 6);
    }
  }

  /**
   * 2. DEFENDER: Heavy armored chassis with energy shield
   */
  class DefenderRobot extends Robot {
    constructor(x, y) {
      super({
        name: "AEGIS-09",
        role: "DEFENDER",
        x,
        y,
        maxHp: 200,
        attack: 18,
        defense: 32,
        speed: 110,
        ability: "Aegis Barrier — Projects an energy shield wall",
        cooldownDuration: 6,
        color: "#0e2238",
        accentColor: "#00f0ff",
      });
    }

    useAbility(squad, effects) {
      if (!super.useAbility(squad, effects)) return false;
      squad.forEach((ally) => {
        ally.shieldTimer = 4.0;
      });
      effects.push({
        type: "pulse",
        x: this.x,
        y: this.y,
        color: this.accentColor,
        maxRadius: 140,
        life: 0.5,
        maxLife: 0.5,
      });
      return true;
    }

    drawChassis(ctx, isHit) {
      const primary = isHit ? "#ff5555" : this.color;
      const accent = isHit ? "#ffffff" : this.accentColor;

      // Broad shoulder armor
      ctx.fillStyle = primary;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.5;
      ctx.fillRect(-32, -24, 64, 52);
      ctx.strokeRect(-32, -24, 64, 52);

      // Core reactor
      ctx.beginPath();
      ctx.arc(0, 2, 11, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();

      // Energy shield arc when attacking or defending
      ctx.beginPath();
      ctx.arc(0, 0, 42, -Math.PI * 0.75, -Math.PI * 0.25);
      ctx.strokeStyle = accent;
      ctx.lineWidth = this.state === "attacking" ? 5 : 2;
      ctx.stroke();
    }
  }

  /**
   * 3. SUPPORT: Hovering drone chassis with rotating repair ring
   */
  class SupportRobot extends Robot {
    constructor(x, y) {
      super({
        name: "LUMINA-7",
        role: "SUPPORT",
        x,
        y,
        maxHp: 130,
        attack: 16,
        defense: 18,
        speed: 200,
        ability: "Nano-Repair Pulse — Restores squad hull integrity",
        cooldownDuration: 5,
        color: "#0d2b26",
        accentColor: "#00ff9d",
      });
    }

    useAbility(squad, effects) {
      if (!super.useAbility(squad, effects)) return false;
      squad.forEach((ally) => {
        ally.hp = Math.min(ally.maxHp, ally.hp + 30);
      });
      effects.push({
        type: "pulse",
        x: this.x,
        y: this.y,
        color: this.accentColor,
        maxRadius: 160,
        life: 0.55,
        maxLife: 0.55,
      });
      return true;
    }

    drawChassis(ctx, isHit) {
      const primary = isHit ? "#ff5555" : this.color;
      const accent = isHit ? "#ffffff" : this.accentColor;

      // Rotating outer ring
      ctx.save();
      ctx.rotate(this.animTime * (this.state === "attacking" ? 6 : 2));
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 1.4);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();

      // Hexagonal drone core
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = accent;
      ctx.stroke();

      // Support cross emblem
      ctx.fillStyle = accent;
      ctx.fillRect(-3, -10, 6, 20);
      ctx.fillRect(-10, -3, 20, 6);
    }
  }

  window.RobotSquad = {
    Robot,
    AttackerRobot,
    DefenderRobot,
    SupportRobot,
  };
})();
