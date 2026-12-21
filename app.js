/* ==========================================================================
   NEON ARCADE — Dynamic Game Registry & Portal Controller
   ========================================================================== */

(() => {
  "use strict";

  const PLACEHOLDER_THUMB = "assets/images/placeholder.svg";

  const CATEGORIES = [
    { name: "Arcade", icon: "🕹️" },
    { name: "Action", icon: "⚡" },
    { name: "Puzzle", icon: "🧩" },
    { name: "Adventure", icon: "🧭" },
    { name: "Racing", icon: "🏎️" },
    { name: "Strategy", icon: "♟️" },
    { name: "Casual", icon: "🎯" }
  ];

  const DIFFICULTY_RANK = {
    easy: 1,
    medium: 2,
    hard: 3
  };

  const MODAL_CONTENT = {
    contact: {
      title: "Contact NEON ARCADE",
      body: `
        <p>Have feedback, bug reports, or a new HTML5 mini-game idea for <strong>NEON ARCADE</strong>?</p>
        <p>Reach out to the arcade team at <strong>hello@neonarcade.local</strong> or submit a pull request in the repository.</p>
        <p>Developers can add new games directly by following the guide in <code>ADDING-GAMES.md</code>.</p>
      `
    },
    privacy: {
      title: "Privacy Policy",
      body: `
        <p><strong>NEON ARCADE</strong> runs 100% client-side in your browser.</p>
        <p>We do not collect personal data, run third-party ad trackers, or require user accounts. Game high scores and preferences are stored locally on your device using browser <code>localStorage</code>.</p>
      `
    }
  };

  const state = {
    games: [],
    recentGames: [],
    search: "",
    category: "All",
    sort: "random"
  };

  const els = {
    heroShowcase: document.getElementById("hero-showcase"),
    heroPlayBtn: document.getElementById("hero-play-btn"),
    heroTotalGames: document.getElementById("hero-total-games"),
    heroAvailableGames: document.getElementById("hero-available-games"),
    featuredGrid: document.getElementById("featured-grid"),
    popularGrid: document.getElementById("popular-grid"),
    popularPrev: document.getElementById("popular-prev"),
    popularNext: document.getElementById("popular-next"),
    gamesGrid: document.getElementById("games-grid"),
    gamesCountPill: document.getElementById("games-count-pill"),
    filterBar: document.getElementById("filter-bar"),
    categoriesGrid: document.getElementById("categories-grid"),
    emptyState: document.getElementById("empty-state"),
    emptyText: document.getElementById("empty-text"),
    resetFiltersBtn: document.getElementById("reset-filters-btn"),
    headerSearchForm: document.getElementById("header-search-form"),
    headerSearchInput: document.getElementById("header-search-input"),
    headerSearchResults: document.getElementById("header-search-results"),
    mobileSearchForm: document.getElementById("mobile-search-form"),
    mobileSearchInput: document.getElementById("mobile-search-input"),
    librarySearchInput: document.getElementById("library-search-input"),
    sortSelect: document.getElementById("sort-select"),
    mobileMenuBtn: document.getElementById("mobile-menu-btn"),
    mobileNav: document.getElementById("mobile-nav"),
    infoModal: document.getElementById("info-modal"),
    modalTitle: document.getElementById("modal-title"),
    modalBody: document.getElementById("modal-body"),
    modalCloseBtn: document.getElementById("modal-close-btn"),
    footerYear: document.getElementById("footer-year")
  };

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizeGame(raw) {
    const status = String(raw?.status || "available").toLowerCase();
    const difficulty = raw?.difficulty || "Medium";
    return {
      id: String(raw?.id || raw?.title || "game").toLowerCase().replace(/\s+/g, "-"),
      title: raw?.title || "Untitled Game",
      description: raw?.description || "Jump in and test your skills in this browser mini-game.",
      category: raw?.category || "Arcade",
      difficulty,
      thumbnail: raw?.thumbnail || PLACEHOLDER_THUMB,
      path: raw?.path || "#",
      featured: Boolean(raw?.featured),
      status
    };
  }

  function getDifficultyBadgeClass(difficulty) {
    const key = String(difficulty).toLowerCase();
    if (key === "easy") return "badge--easy";
    if (key === "hard") return "badge--hard";
    return "badge--medium";
  }

  function getStatusMeta(status) {
    if (status === "available") {
      return { label: "Available", cls: "status-pill--available", playable: true };
    }
    return { label: "Coming Soon", cls: "status-pill--coming-soon", playable: false };
  }

  function buildGameCard(game) {
    const diffClass = getDifficultyBadgeClass(game.difficulty);
    const statusMeta = getStatusMeta(game.status);
    const thumbSrc = escapeHtml(game.thumbnail || PLACEHOLDER_THUMB);
    const titleSafe = escapeHtml(game.title);
    const descSafe = escapeHtml(game.description);
    const catSafe = escapeHtml(game.category);
    const diffSafe = escapeHtml(game.difficulty);
    const pathSafe = escapeHtml(game.path);

    const actionHtml = statusMeta.playable
      ? `<a href="${pathSafe}" class="btn btn-primary btn-sm">Play Now</a>`
      : `<button type="button" class="btn btn-secondary btn-sm btn-disabled" disabled>Soon</button>`;

    return `
      <article class="game-card" data-game-id="${escapeHtml(game.id)}">
        <div class="game-thumb-wrap">
          <img
            class="game-thumb"
            src="${thumbSrc}"
            alt="${titleSafe} game thumbnail"
            width="416"
            height="234"
            loading="lazy"
            decoding="async"
            onerror="this.onerror=null;this.src='${PLACEHOLDER_THUMB}';"
          >
          ${game.featured ? `<span class="game-featured-tag">Featured</span>` : ""}
        </div>
        <div class="game-card-body">
          <div class="game-badges">
            <span class="badge badge--category">${catSafe}</span>
            <span class="badge ${diffClass}">${diffSafe}</span>
          </div>
          <h3 class="game-title">${titleSafe}</h3>
          <p class="game-desc">${descSafe}</p>
          <div class="game-card-footer">
            <span class="status-pill ${statusMeta.cls}">
              <span class="status-dot" aria-hidden="true"></span>
              ${statusMeta.label}
            </span>
            ${actionHtml}
          </div>
        </div>
      </article>
    `;
  }

  function renderHeroShowcase() {
    if (!els.heroShowcase) return;
    const availablePool = state.games.filter((g) => g.status === "available");
    const pool = availablePool.length > 0 ? availablePool : state.games;
    const spotlight = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : null;

    const total = state.games.length;
    const available = state.games.filter((g) => g.status === "available").length;
    if (els.heroTotalGames) els.heroTotalGames.textContent = String(total);
    if (els.heroAvailableGames) els.heroAvailableGames.textContent = String(available);

    if (!spotlight) {
      els.heroShowcase.innerHTML = `<div class="showcase-skeleton">No games registered yet.</div>`;
      return;
    }

    if (els.heroPlayBtn && spotlight.path) {
      els.heroPlayBtn.href = spotlight.path;
    }

    const diffClass = getDifficultyBadgeClass(spotlight.difficulty);
    const statusMeta = getStatusMeta(spotlight.status);

    els.heroShowcase.innerHTML = `
      <div class="showcase-card">
        <div class="showcase-media">
          <img
            src="${escapeHtml(spotlight.thumbnail || PLACEHOLDER_THUMB)}"
            alt="${escapeHtml(spotlight.title)} featured banner"
            width="416"
            height="234"
            fetchpriority="high"
            decoding="async"
            onerror="this.onerror=null;this.src='${PLACEHOLDER_THUMB}';"
          >
          <span class="showcase-pill">Random Spotlight</span>
        </div>
        <div class="showcase-body">
          <div class="showcase-meta">
            <span class="badge badge--category">${escapeHtml(spotlight.category)}</span>
            <span class="badge ${diffClass}">${escapeHtml(spotlight.difficulty)}</span>
          </div>
          <h2 class="showcase-title">${escapeHtml(spotlight.title)}</h2>
          <p class="showcase-desc">${escapeHtml(spotlight.description)}</p>
          <div class="showcase-footer">
            <span class="status-pill ${statusMeta.cls}">
              <span class="status-dot" aria-hidden="true"></span>
              ${statusMeta.label}
            </span>
            <a href="${escapeHtml(spotlight.path)}" class="btn btn-primary btn-sm">Play Now</a>
          </div>
        </div>
      </div>
    `;
  }

  function shuffleArray(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function renderNewlyArrivedGames() {
    if (!els.featuredGrid) return;
    const list = state.recentGames.slice(0, 6);

    if (list.length === 0) {
      els.featuredGrid.innerHTML = `<p class="empty-text">No newly arrived games available right now.</p>`;
      return;
    }

    els.featuredGrid.innerHTML = list.map(buildGameCard).join("");
  }

  function renderPopularGames() {
    if (!els.popularGrid) return;
    const featured = state.games.filter((g) => g.featured && g.status === "available").slice(0, 10);
    const list = featured.length > 0 ? featured : state.games.slice(0, 10);
    els.popularGrid.innerHTML = list.map(buildGameCard).join("");
  }

  function renderHeaderSearchDropdown(query) {
    if (!els.headerSearchResults) return;
    const q = String(query || "").trim().toLowerCase();
    if (!q) {
      els.headerSearchResults.hidden = true;
      els.headerSearchResults.innerHTML = "";
      return;
    }
    const matches = state.games
      .filter((g) => g.title.toLowerCase().includes(q) || g.category.toLowerCase().includes(q))
      .slice(0, 6);
    if (matches.length === 0) {
      els.headerSearchResults.innerHTML = `<div class="search-hit"><span class="search-hit-meta"><strong>No games found</strong><span>Try another keyword</span></span></div>`;
      els.headerSearchResults.hidden = false;
      return;
    }
    els.headerSearchResults.innerHTML = matches
      .map(
        (g) => `
        <a href="${escapeHtml(g.path)}" class="search-hit" role="option">
          <img src="${escapeHtml(g.thumbnail || PLACEHOLDER_THUMB)}" alt="${escapeHtml(g.title)}" width="56" height="32" loading="lazy">
          <div class="search-hit-meta">
            <strong>${escapeHtml(g.title)}</strong>
            <span>${escapeHtml(g.category)} &bull; ${escapeHtml(g.difficulty)}</span>
          </div>
        </a>`
      )
      .join("");
    els.headerSearchResults.hidden = false;
  }

  function renderFilterBar() {
    if (!els.filterBar) return;
    const counts = { All: state.games.length };
    CATEGORIES.forEach((cat) => {
      counts[cat.name] = state.games.filter(
        (g) => g.category.toLowerCase() === cat.name.toLowerCase()
      ).length;
    });

    const chips = [{ name: "All", count: counts.All }].concat(
      CATEGORIES.map((cat) => ({ name: cat.name, count: counts[cat.name] || 0 }))
    );

    els.filterBar.innerHTML = chips
      .map((chip) => {
        const active = state.category.toLowerCase() === chip.name.toLowerCase();
        return `
          <button
            type="button"
            class="filter-chip ${active ? "is-active" : ""}"
            role="tab"
            aria-selected="${active}"
            data-category="${escapeHtml(chip.name)}"
          >
            <span>${escapeHtml(chip.name)}</span>
            <span class="filter-chip-count">${chip.count}</span>
          </button>
        `;
      })
      .join("");
  }

  function renderCategoriesSection() {
    if (!els.categoriesGrid) return;
    els.categoriesGrid.innerHTML = CATEGORIES.map((cat) => {
      const count = state.games.filter(
        (g) => g.category.toLowerCase() === cat.name.toLowerCase()
      ).length;
      const label = count === 1 ? "1 Game" : `${count} Games`;
      const slug = cat.name.toLowerCase();
      return `
        <a href="categories/${escapeHtml(slug)}/index.html" class="category-card" data-category-jump="${escapeHtml(cat.name)}">
          <span class="category-icon" aria-hidden="true">${cat.icon}</span>
          <span class="category-name">${escapeHtml(cat.name)}</span>
          <span class="category-count">${label}</span>
        </a>
      `;
    }).join("");
  }

  function getFilteredAndSortedGames() {
    const query = state.search.trim().toLowerCase();
    const filtered = state.games.filter((game) => {
      const matchesCategory =
        state.category === "All" ||
        game.category.toLowerCase() === state.category.toLowerCase();
      const matchesSearch =
        !query ||
        game.title.toLowerCase().includes(query) ||
        game.description.toLowerCase().includes(query) ||
        game.category.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });

    const sorted = filtered.slice();
    if (state.sort === "random") {
      return sorted;
    }
    sorted.sort((a, b) => {
      switch (state.sort) {
        case "az":
          return a.title.localeCompare(b.title);
        case "za":
          return b.title.localeCompare(a.title);
        case "diff-asc":
          return (
            (DIFFICULTY_RANK[a.difficulty.toLowerCase()] || 2) -
            (DIFFICULTY_RANK[b.difficulty.toLowerCase()] || 2)
          );
        case "diff-desc":
          return (
            (DIFFICULTY_RANK[b.difficulty.toLowerCase()] || 2) -
            (DIFFICULTY_RANK[a.difficulty.toLowerCase()] || 2)
          );
        default:
          return a.title.localeCompare(b.title);
      }
    });

    return sorted;
  }

  function renderAllGames() {
    if (!els.gamesGrid) return;
    const list = getFilteredAndSortedGames();
    const total = state.games.length;
    const available = state.games.filter((g) => g.status === "available").length;

    if (els.gamesCountPill) {
      els.gamesCountPill.textContent = `${list.length} of ${total} (${available} available)`;
    }

    if (list.length === 0) {
      els.gamesGrid.innerHTML = "";
      if (els.emptyState) {
        els.emptyState.hidden = false;
      }
      if (els.emptyText) {
        const msg = state.search.trim()
          ? `No games matched "${state.search.trim()}" in ${state.category}.`
          : `No games found in the ${state.category} category yet.`;
        els.emptyText.textContent = msg;
      }
      return;
    }

    if (els.emptyState) {
      els.emptyState.hidden = true;
    }
    els.gamesGrid.innerHTML = list.map(buildGameCard).join("");
  }

  function syncSearchInputs(value) {
    state.search = value;
    if (els.headerSearchInput && els.headerSearchInput.value !== value) {
      els.headerSearchInput.value = value;
    }
    if (els.mobileSearchInput && els.mobileSearchInput.value !== value) {
      els.mobileSearchInput.value = value;
    }
    if (els.librarySearchInput && els.librarySearchInput.value !== value) {
      els.librarySearchInput.value = value;
    }
    renderHeaderSearchDropdown(value);
    renderAllGames();
  }

  function setCategory(categoryName) {
    state.category = categoryName || "All";
    renderFilterBar();
    renderAllGames();
  }

  function resetFilters() {
    state.category = "All";
    state.sort = "featured";
    if (els.sortSelect) els.sortSelect.value = "featured";
    syncSearchInputs("");
    renderFilterBar();
    renderAllGames();
  }

  function toggleMobileMenu(forceState) {
    if (!els.mobileMenuBtn || !els.mobileNav) return;
    const expanded =
      typeof forceState === "boolean"
        ? forceState
        : els.mobileMenuBtn.getAttribute("aria-expanded") !== "true";
    els.mobileMenuBtn.setAttribute("aria-expanded", String(expanded));
    els.mobileNav.hidden = !expanded;
  }

  function openModal(type) {
    const content = MODAL_CONTENT[type];
    if (!content || !els.infoModal) return;
    if (els.modalTitle) els.modalTitle.textContent = content.title;
    if (els.modalBody) els.modalBody.innerHTML = content.body;
    els.infoModal.hidden = false;
  }

  function closeModal() {
    if (els.infoModal) els.infoModal.hidden = true;
  }

  function bindEvents() {
    [els.headerSearchInput, els.mobileSearchInput, els.librarySearchInput].forEach((input) => {
      if (!input) return;
      input.addEventListener("input", (e) => {
        syncSearchInputs(e.target.value);
      });
    });

    [els.headerSearchForm, els.mobileSearchForm].forEach((form) => {
      if (!form) return;
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        toggleMobileMenu(false);
        if (els.headerSearchResults) els.headerSearchResults.hidden = true;
        document.getElementById("all-games")?.scrollIntoView({ behavior: "smooth" });
      });
    });

    if (els.popularPrev && els.popularGrid) {
      els.popularPrev.addEventListener("click", () => {
        els.popularGrid.scrollBy({ left: -560, behavior: "smooth" });
      });
    }
    if (els.popularNext && els.popularGrid) {
      els.popularNext.addEventListener("click", () => {
        els.popularGrid.scrollBy({ left: 560, behavior: "smooth" });
      });
    }

    document.addEventListener("click", (e) => {
      if (els.headerSearchResults && els.headerSearchForm && !els.headerSearchForm.contains(e.target)) {
        els.headerSearchResults.hidden = true;
      }
    });

    if (els.sortSelect) {
      els.sortSelect.addEventListener("change", (e) => {
        state.sort = e.target.value;
        renderAllGames();
      });
    }

    if (els.filterBar) {
      els.filterBar.addEventListener("click", (e) => {
        const chip = e.target.closest("[data-category]");
        if (!chip) return;
        setCategory(chip.getAttribute("data-category"));
      });
    }

    if (els.categoriesGrid) {
      els.categoriesGrid.addEventListener("click", (e) => {
        const card = e.target.closest("[data-category-jump]");
        if (!card) return;
        setCategory(card.getAttribute("data-category-jump"));
        document.getElementById("all-games")?.scrollIntoView({ behavior: "smooth" });
      });
    }

    if (els.resetFiltersBtn) {
      els.resetFiltersBtn.addEventListener("click", resetFilters);
    }

    if (els.mobileMenuBtn) {
      els.mobileMenuBtn.addEventListener("click", () => toggleMobileMenu());
    }

    document.querySelectorAll(".mobile-nav-link").forEach((link) => {
      link.addEventListener("click", () => toggleMobileMenu(false));
    });

    document.querySelectorAll("[data-modal]").forEach((btn) => {
      btn.addEventListener("click", () => openModal(btn.getAttribute("data-modal")));
    });

    if (els.modalCloseBtn) {
      els.modalCloseBtn.addEventListener("click", closeModal);
    }

    if (els.infoModal) {
      els.infoModal.addEventListener("click", (e) => {
        if (e.target === els.infoModal) closeModal();
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeModal();
        toggleMobileMenu(false);
      }
    });
  }

  async function fetchGamesJsonWithFallback() {
    const candidates = ["games.json", "/games.json"];
    let lastErr = null;
    for (const url of candidates) {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) return data;
        }
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error("Unable to load games.json");
  }

  async function loadGames() {
    try {
      const data = await fetchGamesJsonWithFallback();
      const normalized = Array.isArray(data) ? data.map(normalizeGame) : [];
      state.recentGames = normalized.slice(-6).reverse();
      state.games = shuffleArray(normalized);
      document.querySelectorAll("[data-games-count]").forEach((el) => {
        el.textContent = String(state.games.length);
      });
    } catch (err) {
      console.error("Failed to load games.json:", err);
      state.games = [];
      state.recentGames = [];
      if (els.heroShowcase) {
        els.heroShowcase.innerHTML = `
          <div class="showcase-skeleton">
            Unable to load <code>games.json</code>. Make sure you are running via an HTTP server (e.g. <code>py -m http.server 5500 --directory common</code>).
          </div>
        `;
      }
    }

    renderHeroShowcase();
    renderNewlyArrivedGames();
    renderPopularGames();
    renderFilterBar();
    renderCategoriesSection();
    renderAllGames();
  }

  function init() {
    if (els.footerYear) {
      els.footerYear.textContent = String(new Date().getFullYear());
    }
    const urlQ = new URLSearchParams(window.location.search).get("q");
    if (urlQ) {
      state.search = urlQ;
      if (els.librarySearchInput) els.librarySearchInput.value = urlQ;
      if (els.headerSearchInput) els.headerSearchInput.value = urlQ;
    }
    bindEvents();
    loadGames();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
