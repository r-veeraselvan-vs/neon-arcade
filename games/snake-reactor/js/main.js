/* ==========================================================================
   SNAKE REACTOR — Entry Point & Public Arcade Integration API
   ========================================================================== */

import { SnakeReactorGame } from "./game.js";

/**
 * Create and mount a Snake Reactor game instance inside a target container.
 * @param {HTMLElement} container
 * @param {Object} [options]
 * @returns {{ start: Function, pause: Function, resume: Function, restart: Function, destroy: Function }}
 */
export function createSnakeReactorGame(container, options = {}) {
  if (!container) {
    throw new Error("createSnakeReactorGame requires a valid DOM container.");
  }
  const instance = new SnakeReactorGame(container, options);
  return {
    start: () => instance.start(),
    pause: () => instance.pause(),
    resume: () => instance.resume(),
    restart: () => instance.restart(),
    destroy: () => instance.destroy()
  };
}

// Expose on window for non-module arcade launchers
window.createSnakeReactorGame = createSnakeReactorGame;

// Auto-initialize in Standalone Mode when #snake-reactor-root exists
const standaloneRoot = document.getElementById("snake-reactor-root");
if (standaloneRoot) {
  createSnakeReactorGame(standaloneRoot);
}
