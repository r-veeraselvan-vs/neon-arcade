(() => {
  'use strict';

  const searchWrap = document.getElementById('header-search-wrap');
  const searchInput = document.getElementById('header-search-input');
  const searchPop = document.getElementById('search-results-pop');
  const btnMobileSearch = document.getElementById('btn-mobile-search');
  const btnMobileMenu = document.getElementById('btn-mobile-menu');
  const mobileDrawer = document.getElementById('mobile-drawer');
  const btnRandom = document.getElementById('btn-random-game');
  const allGrid = document.getElementById('all-games-grid');
  const countEl = document.getElementById('visible-games-count');

  // Collect unique games from static HTML tiles (no network calls)
  const uniqueGames = [];
  const seen = new Set();
  document.querySelectorAll('.game-tile[data-game-id]').forEach((el) => {
    const id = el.dataset.gameId;
    if (seen.has(id)) return;
    seen.add(id);
    const img = el.querySelector('img');
    uniqueGames.push({
      id,
      title: el.dataset.title || '',
      category: el.dataset.category || '',
      href: el.getAttribute('href') || '#',
      thumb: img ? (img.getAttribute('src') || '') : '',
    });
  });

  if (btnMobileSearch && searchWrap && searchInput) {
    btnMobileSearch.addEventListener('click', () => {
      const open = searchWrap.classList.toggle('is-open');
      if (open) searchInput.focus();
      else if (searchPop) searchPop.hidden = true;
    });
  }

  if (btnMobileMenu && mobileDrawer) {
    btnMobileMenu.addEventListener('click', () => {
      const isHidden = mobileDrawer.hasAttribute('hidden');
      if (isHidden) {
        mobileDrawer.removeAttribute('hidden');
        btnMobileMenu.setAttribute('aria-expanded', 'true');
      } else {
        mobileDrawer.setAttribute('hidden', '');
        btnMobileMenu.setAttribute('aria-expanded', 'false');
      }
    });
  }

  if (btnRandom && uniqueGames.length > 0) {
    btnRandom.addEventListener('click', () => {
      const pick = uniqueGames[Math.floor(Math.random() * uniqueGames.length)];
      if (pick && pick.href) window.location.href = pick.href;
    });
  }

  function runSearch(raw) {
    const q = String(raw || '').trim().toLowerCase();
    if (allGrid) {
      let visible = 0;
      allGrid.querySelectorAll('.game-tile').forEach((tile) => {
        const hay = `${tile.dataset.title || ''} ${tile.dataset.category || ''}`.toLowerCase();
        const match = !q || hay.includes(q);
        tile.hidden = !match;
        if (match) visible++;
      });
      if (countEl) countEl.textContent = String(visible);
    }

    if (searchPop) {
      if (!q) {
        searchPop.hidden = true;
        searchPop.innerHTML = '';
        return;
      }
      const hits = uniqueGames
        .filter((g) => g.title.toLowerCase().includes(q) || g.category.toLowerCase().includes(q))
        .slice(0, 8);
      if (hits.length === 0) {
        searchPop.innerHTML = '<div class="search-pop-item"><span>No matching games found</span></div>';
      } else {
        searchPop.innerHTML = hits
          .map(
            (g) =>
              `<a class="search-pop-item" href="${g.href}"><img src="${g.thumb}" alt="${g.title}" width="56" height="32" loading="lazy"><div><strong>${g.title}</strong><div style="font-size:0.72rem;color:#94a3b8;">${g.category}</div></div></a>`
          )
          .join('');
      }
      searchPop.hidden = false;
    }
  }

  if (searchInput) {
    searchInput.addEventListener('input', (e) => runSearch(e.target.value), { passive: true });
    const urlQ = new URLSearchParams(window.location.search).get('q');
    if (urlQ) {
      searchInput.value = urlQ;
      runSearch(urlQ);
    }
  }

  document.addEventListener('click', (e) => {
    if (searchPop && searchWrap && !searchWrap.contains(e.target) && e.target !== btnMobileSearch) {
      searchPop.hidden = true;
    }
  }, { passive: true });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (searchPop) searchPop.hidden = true;
      if (searchWrap) searchWrap.classList.remove('is-open');
      if (mobileDrawer && !mobileDrawer.hasAttribute('hidden')) {
        mobileDrawer.setAttribute('hidden', '');
        if (btnMobileMenu) btnMobileMenu.setAttribute('aria-expanded', 'false');
      }
    }
  });
})();
