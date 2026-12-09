/* ==========================================================================
   SNAKE REACTOR — HTML5 Canvas Renderer
   ========================================================================== */

export class Renderer {
  constructor(canvas, cols, rows) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.cols = cols;
    this.rows = rows;
    this.width = 640;
    this.height = 480;
    this.cellW = this.width / this.cols;
    this.cellH = this.height / this.rows;
    this.gridPhase = 0;
  }

  resize(cssWidth, cssHeight) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(240, Math.floor(cssWidth));
    const h = Math.max(180, Math.floor(cssHeight));
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = w;
    this.height = h;
    this.cellW = w / this.cols;
    this.cellH = h / this.rows;
  }

  render(state, alpha, dt) {
    const ctx = this.ctx;
    this.gridPhase = (this.gridPhase + dt * 18) % 40;

    // Background
    ctx.fillStyle = "#050a18";
    ctx.fillRect(0, 0, this.width, this.height);

    this._drawGrid(ctx);
    this._drawMagneticField(ctx, state.obstacles.magneticField, dt);
    this._drawPlasmaZones(ctx, state.obstacles.plasmaZones);
    this._drawLasers(ctx, state.obstacles.lasers);
    this._drawBlocks(ctx, state.obstacles.blocks);
    this._drawMines(ctx, state.obstacles.mines);

    if (state.orb) {
      this._drawOrb(ctx, state.orb, state.elapsed);
    }
    if (state.obstacles.reactorCore) {
      this._drawReactorCore(ctx, state.obstacles.reactorCore, state.elapsed);
    }
    if (state.powerups.item) {
      this._drawPowerUpItem(ctx, state.powerups.item, state.elapsed);
    }

    this._drawSnake(ctx, state.snake, state.powerups, alpha, state.elapsed);
    this._drawParticles(ctx, state.particles);
    this._drawPopups(ctx, state.particles.popups);
  }

  _drawGrid(ctx) {
    ctx.save();
    ctx.strokeStyle = "rgba(0, 243, 255, 0.065)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < this.cols; c++) {
      const x = Math.round(c * this.cellW) + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
    }
    for (let r = 1; r < this.rows; r++) {
      const y = Math.round(r * this.cellH) + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
    }
    ctx.stroke();

    // Subtle animated scanline
    const scanY = (this.gridPhase / 40) * this.height;
    const grad = ctx.createLinearGradient(0, scanY - 24, 0, scanY + 24);
    grad.addColorStop(0, "rgba(0, 243, 255, 0)");
    grad.addColorStop(0.5, "rgba(0, 243, 255, 0.05)");
    grad.addColorStop(1, "rgba(0, 243, 255, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, scanY - 24, this.width, 48);
    ctx.restore();
  }

  _drawMagneticField(ctx, field, _dt) {
    if (!field) return;
    const cx = (field.x + 0.5) * this.cellW;
    const cy = (field.y + 0.5) * this.cellH;
    const radius = Math.min(this.cellW, this.cellH) * 2.8;

    ctx.save();
    ctx.strokeStyle = "rgba(176, 38, 255, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "rgba(176, 38, 255, 0.12)";
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawPlasmaZones(ctx, zones) {
    for (const z of zones) {
      const x = z.x * this.cellW;
      const y = z.y * this.cellH;
      const w = z.w * this.cellW;
      const h = z.h * this.cellH;

      ctx.save();
      if (z.state === "warning") {
        ctx.strokeStyle = "rgba(255, 42, 133, 0.75)";
        ctx.fillStyle = "rgba(255, 42, 133, 0.08)";
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 2;
        ctx.fillRect(x, y, w, h);
        ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      } else {
        ctx.fillStyle = "rgba(255, 42, 133, 0.28)";
        ctx.strokeStyle = "#ff2a85";
        ctx.lineWidth = 2;
        ctx.fillRect(x, y, w, h);
        ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      }
      ctx.restore();
    }
  }

  _drawLasers(ctx, lasers) {
    for (const l of lasers) {
      ctx.save();
      const x1 = l.orientation === "h" ? l.start * this.cellW : (l.pos + 0.5) * this.cellW;
      const y1 = l.orientation === "h" ? (l.pos + 0.5) * this.cellH : l.start * this.cellH;
      const x2 = l.orientation === "h" ? (l.end + 1) * this.cellW : (l.pos + 0.5) * this.cellW;
      const y2 = l.orientation === "h" ? (l.pos + 0.5) * this.cellH : (l.end + 1) * this.cellH;

      if (l.state === "warning") {
        ctx.strokeStyle = "rgba(251, 191, 36, 0.85)";
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 2;
      } else {
        ctx.strokeStyle = "#ff2a85";
        ctx.lineWidth = Math.min(this.cellW, this.cellH) * 0.48;
        ctx.lineCap = "round";
      }
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawBlocks(ctx, blocks) {
    ctx.save();
    for (const b of blocks) {
      const pad = 2;
      const x = b.x * this.cellW + pad;
      const y = b.y * this.cellH + pad;
      const w = this.cellW - pad * 2;
      const h = this.cellH - pad * 2;

      ctx.fillStyle = "#1e1b4b";
      ctx.strokeStyle = "#b026ff";
      ctx.lineWidth = 1.8;
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);

      ctx.fillStyle = "rgba(176, 38, 255, 0.35)";
      ctx.fillRect(x + w * 0.25, y + h * 0.25, w * 0.5, h * 0.5);
    }
    ctx.restore();
  }

  _drawMines(ctx, mines) {
    ctx.save();
    for (const m of mines) {
      const cx = (m.x + 0.5) * this.cellW;
      const cy = (m.y + 0.5) * this.cellH;
      const r = Math.min(this.cellW, this.cellH) * 0.34;

      ctx.fillStyle = "#ff2a85";
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - r * 1.2, cy);
      ctx.lineTo(cx + r * 1.2, cy);
      ctx.moveTo(cx, cy - r * 1.2);
      ctx.lineTo(cx, cy + r * 1.2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawOrb(ctx, orb, elapsed) {
    const cx = (orb.x + 0.5) * this.cellW;
    const cy = (orb.y + 0.5) * this.cellH;
    const pulse = 1 + Math.sin(elapsed * 6) * 0.14;
    const baseR = Math.min(this.cellW, this.cellH) * 0.32 * pulse;
    const color = orb.kind === "bonus" ? "#fbbf24" : "#00f3ff";

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(cx, cy, baseR * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawReactorCore(ctx, core, elapsed) {
    const cx = (core.x + 0.5) * this.cellW;
    const cy = (core.y + 0.5) * this.cellH;
    const r = Math.min(this.cellW, this.cellH) * (0.38 + Math.sin(elapsed * 8) * 0.08);

    ctx.save();
    ctx.shadowColor = "#ff2a85";
    ctx.shadowBlur = 16;
    ctx.fillStyle = "#ff2a85";
    ctx.translate(cx, cy);
    ctx.rotate(elapsed * 2.5);
    ctx.fillRect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-r * 0.3, -r * 0.3, r * 0.6, r * 0.6);
    ctx.restore();
  }

  _drawPowerUpItem(ctx, item, elapsed) {
    const cx = (item.x + 0.5) * this.cellW;
    const cy = (item.y + 0.5) * this.cellH;
    const r = Math.min(this.cellW, this.cellH) * (0.36 + Math.sin(elapsed * 5) * 0.06);

    ctx.save();
    ctx.strokeStyle = item.type.color;
    ctx.fillStyle = "rgba(8, 15, 36, 0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = item.type.color;
    ctx.font = `800 ${Math.max(9, Math.floor(r * 0.95))}px monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(item.type.short, cx, cy + 0.5);
    ctx.restore();
  }

  _drawSnake(ctx, snake, powerups, alpha, elapsed) {
    const segs = snake.segments;
    const prev = snake.prevSegments;
    const isGhost = powerups.isGhost();
    const hasShield = powerups.hasShield();

    ctx.save();
    if (isGhost) {
      ctx.globalAlpha = 0.55;
    }

    for (let i = segs.length - 1; i >= 0; i--) {
      const curr = segs[i];
      const p = prev[i] || curr;
      const ix = p.x + (curr.x - p.x) * alpha;
      const iy = p.y + (curr.y - p.y) * alpha;

      const cx = (ix + 0.5) * this.cellW;
      const cy = (iy + 0.5) * this.cellH;
      const pad = i === 0 ? 1.5 : 2.5;
      const w = this.cellW - pad * 2;
      const h = this.cellH - pad * 2;

      if (i === 0) {
        ctx.shadowColor = "#00ff88";
        ctx.shadowBlur = 12;
        ctx.fillStyle = "#00ff88";
      } else {
        ctx.shadowBlur = 0;
        const ratio = i / Math.max(1, segs.length - 1);
        ctx.fillStyle = ratio < 0.5 ? "#00e5a3" : "#00b4d8";
      }

      const x = cx - w / 2;
      const y = cy - h / 2;
      const rad = Math.min(w, h) * 0.28;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, rad);
      ctx.fill();

      // Shield aura around head
      if (i === 0 && hasShield) {
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#00f3ff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(w, h) * (0.72 + Math.sin(elapsed * 7) * 0.05), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  _drawParticles(ctx, particles) {
    ctx.save();
    for (let i = 0; i < particles.pool.length; i++) {
      const p = particles.pool[i];
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.restore();
  }

  _drawPopups(ctx, popups) {
    if (popups.length === 0) return;
    ctx.save();
    ctx.font = "800 13px monospace";
    ctx.textAlign = "center";
    for (const pop of popups) {
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.restore();
  }
}
