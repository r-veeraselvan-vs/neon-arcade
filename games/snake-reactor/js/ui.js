/* ==========================================================================
   SNAKE REACTOR — UI Builder, HUD & Overlays Controller
   ========================================================================== */

export class UIController {
  constructor(container, callbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.root = null;
    this.els = {};
    this._buildDOM();
    this._bindEvents();
  }

  _buildDOM() {
    this.container.innerHTML = `
      <div class="snake-reactor-app">
        <header class="snake-reactor-header">
          <div class="snake-reactor-brand-group">
            <button type="button" class="snake-reactor-back-btn" data-action="back" aria-label="Back to Arcade">
              &larr; Arcade
            </button>
            <div class="snake-reactor-logo-wrap">
              <h1 class="snake-reactor-logo">SNAKE <span class="snake-reactor-logo-accent">REACTOR</span></h1>
              <p class="snake-reactor-subtitle">SURVIVE THE REACTOR</p>
            </div>
          </div>
          <div class="snake-reactor-header-actions">
            <button type="button" class="snake-reactor-icon-btn" data-action="sound" aria-label="Toggle Sound" title="Toggle Sound">
              <span aria-hidden="true">&#128266;</span>
              <span class="snake-reactor-btn-label" data-el="sound-label">SOUND: ON</span>
            </button>
            <button type="button" class="snake-reactor-icon-btn" data-action="pause" aria-label="Pause Game" title="Pause (Space)" disabled>
              <span aria-hidden="true">&#9208;</span>
              <span class="snake-reactor-btn-label" data-el="pause-label">PAUSE</span>
            </button>
            <button type="button" class="snake-reactor-icon-btn" data-action="restart" aria-label="Restart Game" title="Restart (R)" disabled>
              <span aria-hidden="true">&#8635;</span>
              <span class="snake-reactor-btn-label">RESTART</span>
            </button>
          </div>
        </header>

        <section class="snake-reactor-hud" aria-label="Game HUD">
          <div class="snake-reactor-stat-card">
            <span class="snake-reactor-stat-label">Score</span>
            <span class="snake-reactor-stat-value" data-el="hud-score">0</span>
          </div>
          <div class="snake-reactor-stat-card">
            <span class="snake-reactor-stat-label">Best</span>
            <span class="snake-reactor-stat-value snake-reactor-stat-value--purple" data-el="hud-best">0</span>
          </div>
          <div class="snake-reactor-stat-card">
            <span class="snake-reactor-stat-label">Length</span>
            <span class="snake-reactor-stat-value snake-reactor-stat-value--green" data-el="hud-length">4</span>
          </div>
          <div class="snake-reactor-stat-card">
            <span class="snake-reactor-stat-label">Level</span>
            <span class="snake-reactor-stat-value snake-reactor-stat-value--amber" data-el="hud-level">1</span>
          </div>
          <div class="snake-reactor-stat-card">
            <span class="snake-reactor-stat-label">Time</span>
            <span class="snake-reactor-stat-value" data-el="hud-time">0.0s</span>
          </div>
          <div class="snake-reactor-stat-card">
            <span class="snake-reactor-stat-label">Multi</span>
            <span class="snake-reactor-stat-value snake-reactor-stat-value--pink" data-el="hud-multi">1x</span>
          </div>
        </section>

        <div class="snake-reactor-powerup-bar" data-el="powerup-bar" aria-live="polite"></div>

        <main class="snake-reactor-workspace">
          <aside class="snake-reactor-side-panel" aria-label="Reactor Telemetry">
            <h2 class="snake-reactor-panel-heading">Telemetry</h2>
            <div class="snake-reactor-info-list">
              <div class="snake-reactor-info-row"><span>Mode</span><strong data-el="side-mode">CLASSIC</strong></div>
              <div class="snake-reactor-info-row"><span>Games Played</span><strong data-el="side-games">0</strong></div>
              <div class="snake-reactor-info-row"><span>Total Energy</span><strong data-el="side-energy">0</strong></div>
              <div class="snake-reactor-info-row"><span>Max Level</span><strong data-el="side-maxlevel">1</strong></div>
            </div>
            <h2 class="snake-reactor-panel-heading">Controls</h2>
            <div class="snake-reactor-info-list">
              <div class="snake-reactor-info-row"><span>Move</span><strong>WASD / Arrows</strong></div>
              <div class="snake-reactor-info-row"><span>Pause</span><strong>Space</strong></div>
              <div class="snake-reactor-info-row"><span>Restart</span><strong>R</strong></div>
              <div class="snake-reactor-info-row"><span>Menu</span><strong>Esc</strong></div>
            </div>
          </aside>

          <div class="snake-reactor-stage" data-el="stage">
            <canvas class="snake-reactor-canvas" data-el="canvas" aria-label="Snake Reactor Arena"></canvas>
            <div class="snake-reactor-banner snake-reactor-banner--level snake-reactor-hidden" data-el="level-banner">LEVEL UP!</div>
            <div class="snake-reactor-banner snake-reactor-banner--warning snake-reactor-hidden" data-el="warning-banner">WARNING</div>

            <!-- MAIN MENU OVERLAY -->
            <section class="snake-reactor-overlay" data-el="overlay-menu" aria-label="Main Menu">
              <div class="snake-reactor-modal">
                <p class="snake-reactor-modal-tag">SURVIVE. COLLECT. EVOLVE.</p>
                <h2 class="snake-reactor-modal-title">SNAKE REACTOR</h2>
                <p class="snake-reactor-modal-desc">
                  Control your energy snake, collect reactor cores, and survive an increasingly dangerous reactor.
                </p>

                <div class="snake-reactor-mode-grid" data-el="mode-grid">
                  <button type="button" class="snake-reactor-mode-btn is-active" data-mode="classic">
                    <span class="snake-reactor-mode-name">CLASSIC MODE</span>
                    <span class="snake-reactor-mode-best" data-best="classic">Best: 0</span>
                  </button>
                  <button type="button" class="snake-reactor-mode-btn" data-mode="survival">
                    <span class="snake-reactor-mode-name">SURVIVAL MODE</span>
                    <span class="snake-reactor-mode-best" data-best="survival">Best: 0</span>
                  </button>
                  <button type="button" class="snake-reactor-mode-btn" data-mode="endless">
                    <span class="snake-reactor-mode-name">ENDLESS REACTOR</span>
                    <span class="snake-reactor-mode-best" data-best="endless">Best: 0</span>
                  </button>
                </div>

                <div class="snake-reactor-btn-stack">
                  <button type="button" class="snake-reactor-btn snake-reactor-btn--primary" data-action="start">
                    START GAME
                  </button>
                  <div class="snake-reactor-btn-row">
                    <button type="button" class="snake-reactor-btn snake-reactor-btn--secondary" data-action="howto">
                      HOW TO PLAY
                    </button>
                    <button type="button" class="snake-reactor-btn snake-reactor-btn--secondary" data-action="sound">
                      <span data-el="menu-sound-label">SOUND: ON</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            <!-- HOW TO PLAY OVERLAY -->
            <section class="snake-reactor-overlay" data-el="overlay-howto" hidden aria-label="How to Play">
              <div class="snake-reactor-modal">
                <p class="snake-reactor-modal-tag">REACTOR BRIEFING</p>
                <h2 class="snake-reactor-modal-title">HOW TO PLAY</h2>
                <div class="snake-reactor-howto-box">
                  <div><strong>Orbs:</strong> Cyan (+10), Bonus Gold (+25), Rare Core (+50). Every 5 orbs raises the Level.</div>
                  <div><strong>Hazards:</strong> Avoid arena walls, your own tail, Reactor Blocks, Energy Mines, Laser Walls, and Plasma Zones.</div>
                  <div><strong>Power-Ups:</strong> Shield (absorbs 1 hit), Overdrive (speed), Time Dilation (slow), 2X Multi, Phase Ghost (pass obstacles).</div>
                  <div><strong>Controls:</strong> Arrow Keys / WASD on desktop, swipe or use the D-pad on mobile.</div>
                </div>
                <button type="button" class="snake-reactor-btn snake-reactor-btn--primary" data-action="close-howto">
                  BACK TO MENU
                </button>
              </div>
            </section>

            <!-- PAUSE OVERLAY -->
            <section class="snake-reactor-overlay" data-el="overlay-pause" hidden aria-label="Pause Menu">
              <div class="snake-reactor-modal">
                <p class="snake-reactor-modal-tag">CORE STABILIZED</p>
                <h2 class="snake-reactor-modal-title">REACTOR PAUSED</h2>
                <div class="snake-reactor-btn-stack">
                  <button type="button" class="snake-reactor-btn snake-reactor-btn--primary" data-action="resume">RESUME</button>
                  <button type="button" class="snake-reactor-btn snake-reactor-btn--secondary" data-action="restart">RESTART</button>
                  <button type="button" class="snake-reactor-btn snake-reactor-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>

            <!-- GAME OVER OVERLAY -->
            <section class="snake-reactor-overlay" data-el="overlay-gameover" hidden aria-label="Game Over">
              <div class="snake-reactor-modal">
                <p class="snake-reactor-modal-tag snake-reactor-modal-tag--danger">CRITICAL CONTAINMENT BREACH</p>
                <h2 class="snake-reactor-modal-title">REACTOR FAILURE</h2>
                <div class="snake-reactor-go-grid">
                  <div class="snake-reactor-go-box">
                    <span class="snake-reactor-go-label">Final Score</span>
                    <span class="snake-reactor-go-val" data-el="go-score">0</span>
                  </div>
                  <div class="snake-reactor-go-box">
                    <span class="snake-reactor-go-label">Best Score</span>
                    <span class="snake-reactor-go-val" data-el="go-best">0</span>
                  </div>
                  <div class="snake-reactor-go-box">
                    <span class="snake-reactor-go-label">Snake Length</span>
                    <span class="snake-reactor-go-val" data-el="go-length">4</span>
                  </div>
                  <div class="snake-reactor-go-box">
                    <span class="snake-reactor-go-label">Survival Time</span>
                    <span class="snake-reactor-go-val" data-el="go-time">0.0s</span>
                  </div>
                  <div class="snake-reactor-go-box">
                    <span class="snake-reactor-go-label">Level Reached</span>
                    <span class="snake-reactor-go-val" data-el="go-level">1</span>
                  </div>
                  <div class="snake-reactor-go-box">
                    <span class="snake-reactor-go-label">Energy Collected</span>
                    <span class="snake-reactor-go-val" data-el="go-energy">0</span>
                  </div>
                </div>
                <div class="snake-reactor-btn-stack">
                  <button type="button" class="snake-reactor-btn snake-reactor-btn--primary" data-action="restart">PLAY AGAIN</button>
                  <button type="button" class="snake-reactor-btn snake-reactor-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>
          </div>

          <aside class="snake-reactor-side-panel" aria-label="Power-Ups and Hazards">
            <h2 class="snake-reactor-panel-heading">Power-Ups</h2>
            <div class="snake-reactor-info-list">
              <div class="snake-reactor-legend-item"><span class="snake-reactor-swatch" style="background:#00f3ff"></span><span>SHD: Absorbs 1 Hit</span></div>
              <div class="snake-reactor-legend-item"><span class="snake-reactor-swatch" style="background:#fbbf24"></span><span>SPD: Speed Boost</span></div>
              <div class="snake-reactor-legend-item"><span class="snake-reactor-swatch" style="background:#b026ff"></span><span>SLW: Slow Motion</span></div>
              <div class="snake-reactor-legend-item"><span class="snake-reactor-swatch" style="background:#00ff88"></span><span>2X: Double Score</span></div>
              <div class="snake-reactor-legend-item"><span class="snake-reactor-swatch" style="background:#e2e8f0"></span><span>GHT: Ghost Mode</span></div>
            </div>
            <h2 class="snake-reactor-panel-heading">Hazards</h2>
            <div class="snake-reactor-info-list">
              <div class="snake-reactor-legend-item"><span class="snake-reactor-swatch" style="background:#b026ff"></span><span>Reactor Blocks</span></div>
              <div class="snake-reactor-legend-item"><span class="snake-reactor-swatch" style="background:#ff2a85"></span><span>Moving Mines &amp; Lasers</span></div>
            </div>
          </aside>
        </main>

        <!-- MOBILE ON-SCREEN D-PAD -->
        <div class="snake-reactor-dpad-wrap" data-el="dpad">
          <div class="snake-reactor-dpad" role="group" aria-label="Directional Controls">
            <button type="button" class="snake-reactor-dpad-btn snake-reactor-dpad-up" data-dir="up" aria-label="Move Up">&#9650;</button>
            <button type="button" class="snake-reactor-dpad-btn snake-reactor-dpad-left" data-dir="left" aria-label="Move Left">&#9664;</button>
            <button type="button" class="snake-reactor-dpad-btn snake-reactor-dpad-down" data-dir="down" aria-label="Move Down">&#9660;</button>
            <button type="button" class="snake-reactor-dpad-btn snake-reactor-dpad-right" data-dir="right" aria-label="Move Right">&#9654;</button>
          </div>
        </div>
      </div>
    `;

    this.root = this.container.querySelector(".snake-reactor-app");
    this.root.querySelectorAll("[data-el]").forEach((node) => {
      this.els[node.getAttribute("data-el")] = node;
    });
    this.els.pauseBtn = this.root.querySelector('[data-action="pause"]');
    this.els.restartBtn = this.root.querySelector('[data-action="restart"]');
    this.els.soundBtns = this.root.querySelectorAll('[data-action="sound"]');
    this.els.modeBtns = this.root.querySelectorAll("[data-mode]");
  }

  _bindEvents() {
    this._onClick = (e) => {
      const modeBtn = e.target.closest("[data-mode]");
      if (modeBtn) {
        this.callbacks.onSelectMode?.(modeBtn.getAttribute("data-mode"));
        return;
      }

      const actionBtn = e.target.closest("[data-action]");
      if (!actionBtn) return;
      const action = actionBtn.getAttribute("data-action");
      switch (action) {
        case "start":
          this.callbacks.onStart?.();
          break;
        case "pause":
          this.callbacks.onPauseToggle?.();
          break;
        case "resume":
          this.callbacks.onResume?.();
          break;
        case "restart":
          this.callbacks.onRestart?.();
          break;
        case "menu":
          this.callbacks.onMenu?.();
          break;
        case "sound":
          this.callbacks.onToggleSound?.();
          break;
        case "howto":
          this.els["overlay-howto"].hidden = false;
          this.els["overlay-menu"].hidden = true;
          break;
        case "close-howto":
          this.els["overlay-howto"].hidden = true;
          this.els["overlay-menu"].hidden = false;
          break;
        case "back":
          this.callbacks.onExit?.();
          break;
      }
    };

    this.root.addEventListener("click", this._onClick);
  }

  setMode(mode, storageData) {
    this.els.modeBtns.forEach((btn) => {
      const m = btn.getAttribute("data-mode");
      btn.classList.toggle("is-active", m === mode);
      const bestEl = btn.querySelector(`[data-best="${m}"]`);
      if (bestEl && storageData) {
        bestEl.textContent = `Best: ${storageData.bestByMode[m] ?? 0}`;
      }
    });
    if (this.els["side-mode"]) {
      this.els["side-mode"].textContent = mode.toUpperCase();
    }
  }

  setSoundEnabled(enabled) {
    const label = enabled ? "SOUND: ON" : "SOUND: OFF";
    if (this.els["sound-label"]) this.els["sound-label"].textContent = label;
    if (this.els["menu-sound-label"]) this.els["menu-sound-label"].textContent = label;
    this.els.soundBtns.forEach((btn) => btn.classList.toggle("is-muted", !enabled));
  }

  updateTelemetry(storageData) {
    if (!storageData) return;
    if (this.els["side-games"]) this.els["side-games"].textContent = String(storageData.totalGames);
    if (this.els["side-energy"]) this.els["side-energy"].textContent = String(storageData.totalEnergy);
    if (this.els["side-maxlevel"]) this.els["side-maxlevel"].textContent = String(storageData.highestLevel);
  }

  updateHUD({ score, best, length, level, elapsed, multiplier, activePowerUps, warningText }) {
    this.els["hud-score"].textContent = String(score);
    this.els["hud-best"].textContent = String(best);
    this.els["hud-length"].textContent = String(length);
    this.els["hud-level"].textContent = String(level);
    this.els["hud-time"].textContent = `${elapsed.toFixed(1)}s`;
    this.els["hud-multi"].textContent = `${multiplier}x`;

    const bar = this.els["powerup-bar"];
    bar.innerHTML = "";
    for (const p of activePowerUps) {
      const pill = document.createElement("span");
      pill.className = "snake-reactor-powerup-pill";
      pill.style.color = p.color;
      pill.textContent = p.remaining === null ? `${p.label}: ACTIVE` : `${p.label}: ${p.remaining.toFixed(1)}s`;
      bar.appendChild(pill);
    }

    const warnEl = this.els["warning-banner"];
    if (warningText) {
      warnEl.textContent = warningText;
      warnEl.classList.remove("snake-reactor-hidden");
    } else {
      warnEl.classList.add("snake-reactor-hidden");
    }
  }

  showLevelUp(level) {
    const banner = this.els["level-banner"];
    banner.textContent = `LEVEL ${level} — REACTOR SURGE`;
    banner.classList.remove("snake-reactor-hidden");
    clearTimeout(this._levelTimer);
    this._levelTimer = setTimeout(() => {
      banner.classList.add("snake-reactor-hidden");
    }, 1800);
  }

  triggerShake() {
    const stage = this.els.stage;
    stage.classList.remove("is-shaking");
    void stage.offsetWidth;
    stage.classList.add("is-shaking");
  }

  setScreenState(gameState, stats = null) {
    this.els["overlay-menu"].hidden = gameState !== "MAIN_MENU";
    this.els["overlay-howto"].hidden = true;
    this.els["overlay-pause"].hidden = gameState !== "PAUSED";
    this.els["overlay-gameover"].hidden = gameState !== "GAME_OVER";

    const isPlayingOrPaused = gameState === "PLAYING" || gameState === "PAUSED";
    this.els.pauseBtn.disabled = !isPlayingOrPaused;
    this.els.restartBtn.disabled = !isPlayingOrPaused;
    const pauseLabel = this.els.pauseBtn.querySelector(".snake-reactor-btn-label");
    if (pauseLabel) {
      pauseLabel.textContent = gameState === "PAUSED" ? "RESUME" : "PAUSE";
    }

    if (gameState === "GAME_OVER" && stats) {
      this.els["go-score"].textContent = String(stats.score);
      this.els["go-best"].textContent = String(stats.best);
      this.els["go-length"].textContent = String(stats.length);
      this.els["go-time"].textContent = `${stats.elapsed.toFixed(1)}s`;
      this.els["go-level"].textContent = String(stats.level);
      this.els["go-energy"].textContent = String(stats.energyCollected);
    }
  }

  destroy() {
    clearTimeout(this._levelTimer);
    this.root.removeEventListener("click", this._onClick);
    this.container.innerHTML = "";
  }
}
