(() => {
  "use strict";

  class EnemyRobot {
    /**
     * @param {Object} config
     * @param {string} config.name
     * @param {string} config.type
     * @param {number} config.x
     * @param {number} config.y
     * @param {number} config.maxHp
     * @param {number} config.speed
     * @param {number} config.attack
     * @param {string} config.color
     * @param {string} config.accentColor
     * @param {number} [config.patrolRange=110]
     */
    constructor(config) {
      this.name = config.name;
      this.type = config.type;
      this.x = config.x;
      this.y = config.y;
      this.patrolCenterX = config.x;
      this.patrolRange = config.patrolRange || 110;
      this.patrolDir = Math.random() < 0.5 ? 1 : -1;
      this.facing = this.patrolDir;

      this.maxHp = config.maxHp;
      this.hp = config.maxHp;
      this.speed = config.speed;
      this.attack = config.attack;

      this.color = config.color;
      this.accentColor = config.accentColor;
      this.radius = 28;

      this.state = "patrol"; // "patrol" | "chase" | "attack" | "damage"
      this.animTime = Math.random() * 10;
      this.stateTimer = 0;
      this.attackCooldown = 1.2 + Math.random() * 1.2;
      this.detectionRange = config.detectionRange || 420;
      this.preferredRange = config.preferredRange || 190;
      this.fireRate = config.fireRate || 2.2;
      this.destroyed = false;
    }

    takeDamage(rawDamage) {
      if (this.destroyed) return false;
      this.hp = Math.max(0, this.hp - rawDamage);
      this.state = "damage";
      this.stateTimer = 0.35;
      if (this.hp <= 0) {
        this.destroyed = true;
        return true;
      }
      return false;
    }

    findTarget(squad) {
      let best = null;
      let minDist = this.detectionRange;
      for (const ally of squad) {
        const d = Math.hypot(ally.x - this.x, ally.y - this.y);
        if (d < minDist) {
          minDist = d;
          best = ally;
        }
      }
      return best ? { target: best, dist: minDist } : null;
    }

    update(dt, squad, bounds, projectiles = []) {
      if (this.destroyed) return;
      this.animTime += dt;

      if (this.stateTimer > 0) {
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.state = "patrol";
        }
      }

      if (this.attackCooldown > 0) {
        this.attackCooldown -= dt;
      }

      const detected = this.state !== "damage" ? this.findTarget(squad) : null;

      if (detected) {
        const { target, dist } = detected;
        const dx = target.x - this.x;
        const dy = target.y - this.y;
        const nx = dx / (dist || 1);
        const ny = dy / (dist || 1);
        this.facing = dx < 0 ? -1 : 1;

        if (dist > this.preferredRange) {
          // Chase target
          this.state = "chase";
          this.x += nx * this.speed * dt;
          this.y += ny * this.speed * dt;
        } else if (this.type === "SCOUT" && dist < this.preferredRange * 0.75) {
          // Scout strafes/backs off to maintain skirmish distance
          this.state = "chase";
          this.x -= nx * this.speed * 0.6 * dt;
          this.y += nx * this.speed * 0.5 * dt;
        }

        // Fire projectile when cooldown is ready
        if (this.attackCooldown <= 0 && dist <= this.preferredRange + 110) {
          this.state = "attack";
          this.stateTimer = 0.35;
          this.attackCooldown = this.fireRate;
          this.fireAt(target, projectiles);
        }
      } else if (this.state === "patrol") {
        // Patrol movement
        this.x += this.patrolDir * this.speed * dt;
        this.facing = this.patrolDir;

        if (this.x > this.patrolCenterX + this.patrolRange || this.x > bounds.width - 45) {
          this.patrolDir = -1;
        } else if (this.x < this.patrolCenterX - this.patrolRange || this.x < 45) {
          this.patrolDir = 1;
        }
      }

      // Clamp enemy inside arena bounds
      this.x = Math.min(Math.max(this.x, 40), Math.max(40, bounds.width - 40));
      this.y = Math.min(Math.max(this.y, 80), Math.max(80, bounds.height - 90));
    }

    fireAt(target, projectiles) {
      const dx = target.x - this.x;
      const dy = target.y - this.y;
      const dist = Math.hypot(dx, dy) || 1;
      const projSpeed = this.type === "SCOUT" ? 310 : this.type === "HEAVY" ? 220 : 260;
      const projRadius = this.type === "HEAVY" ? 9 : 6;

      projectiles.push({
        x: this.x + this.facing * 20,
        y: this.y,
        vx: (dx / dist) * projSpeed,
        vy: (dy / dist) * projSpeed,
        radius: projRadius,
        damage: this.attack,
        owner: "enemy",
        color: this.accentColor,
      });
    }

    getAnimOffsets() {
      let offsetX = 0;
      let offsetY = Math.sin(this.animTime * 4) * 2.5;
      let tilt = 0;
      let isHit = false;

      if (this.state === "patrol" || this.state === "chase") {
        offsetY = Math.abs(Math.sin(this.animTime * 8)) * -4;
        tilt = Math.sin(this.animTime * 8) * 0.05;
      } else if (this.state === "attack") {
        offsetX = this.facing * 10;
        tilt = this.facing * 0.1;
      } else if (this.state === "damage") {
        offsetX = (Math.random() - 0.5) * 10;
        offsetY = (Math.random() - 0.5) * 6;
        isHit = true;
      }

      return { offsetX, offsetY, tilt, isHit };
    }

    draw(ctx) {
      if (this.destroyed) return;
      const { offsetX, offsetY, tilt, isHit } = this.getAnimOffsets();

      ctx.save();
      ctx.translate(this.x + offsetX, this.y + offsetY);
      ctx.rotate(tilt);
      ctx.scale(this.facing, 1);

      ctx.shadowColor = isHit ? "#ffffff" : this.accentColor;
      ctx.shadowBlur = isHit ? 24 : 14;

      this.drawChassis(ctx, isHit);
      ctx.restore();

      this.drawHealthBar(ctx);
    }

    drawChassis(ctx, isHit) {
      ctx.fillStyle = isHit ? "#ffffff" : this.color;
      ctx.fillRect(-20, -20, 40, 40);
    }

    drawHealthBar(ctx) {
      const barW = 64;
      const barH = 6;
      const bx = this.x - barW / 2;
      const by = this.y - 46;

      ctx.fillStyle = this.accentColor;
      ctx.font = "bold 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(this.name, this.x, by - 6);

      ctx.fillStyle = "rgba(255, 255, 255, 0.15)";
      ctx.fillRect(bx, by, barW, barH);

      ctx.fillStyle = "#ff3b3b";
      ctx.fillRect(bx, by, barW * (this.hp / this.maxHp), barH);
    }
  }

  class ScoutDrone extends EnemyRobot {
    constructor(x, y) {
      super({
        name: "SCOUT-MK1",
        type: "SCOUT",
        x,
        y,
        maxHp: 65,
        speed: 165,
        attack: 12,
        detectionRange: 460,
        preferredRange: 210,
        fireRate: 1.5,
        color: "#2b1d0e",
        accentColor: "#ff9f1c",
        patrolRange: 140,
      });
    }

    drawChassis(ctx, isHit) {
      const primary = isHit ? "#ffffff" : this.color;
      const accent = isHit ? "#ff3b3b" : this.accentColor;

      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(0, -18);
      ctx.lineTo(-22, 0);
      ctx.lineTo(0, 18);
      ctx.closePath();
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = accent;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(6, 0, 5, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();
    }
  }

  class AssaultMech extends EnemyRobot {
    constructor(x, y) {
      super({
        name: "RAVAGER-04",
        type: "ASSAULT",
        x,
        y,
        maxHp: 110,
        speed: 105,
        attack: 20,
        detectionRange: 400,
        preferredRange: 155,
        fireRate: 2.0,
        color: "#2e0f18",
        accentColor: "#ff2a55",
        patrolRange: 100,
      });
    }

    drawChassis(ctx, isHit) {
      const primary = isHit ? "#ffffff" : this.color;
      const accent = isHit ? "#ff3b3b" : this.accentColor;

      ctx.fillStyle = primary;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.fillRect(-20, -22, 40, 44);
      ctx.strokeRect(-20, -22, 40, 44);

      // Blade arm
      ctx.fillStyle = accent;
      ctx.fillRect(18, -6, 14, 10);
      // Visor
      ctx.fillRect(-8, -12, 20, 5);
    }
  }

  class HeavyJuggernaut extends EnemyRobot {
    constructor(x, y) {
      super({
        name: "TITAN-X",
        type: "HEAVY",
        x,
        y,
        maxHp: 180,
        speed: 65,
        attack: 28,
        detectionRange: 440,
        preferredRange: 280,
        fireRate: 2.8,
        color: "#240e2e",
        accentColor: "#b5179e",
        patrolRange: 75,
      });
      this.radius = 34;
    }

    drawChassis(ctx, isHit) {
      const primary = isHit ? "#ffffff" : this.color;
      const accent = isHit ? "#ff3b3b" : this.accentColor;

      ctx.fillStyle = primary;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-28, -26, 56, 52, 8);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();
    }
  }

  window.EnemySquad = {
    EnemyRobot,
    ScoutDrone,
    AssaultMech,
    HeavyJuggernaut,
  };
})();
