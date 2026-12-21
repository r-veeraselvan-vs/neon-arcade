(() => {
  'use strict';

  const searchWrap = document.getElementById('header-search-wrap');
  const searchInput = document.getElementById('header-search-input');
  const searchPop = document.getElementById('search-results-pop');
  const btnMobileSearch = document.getElementById('btn-mobile-search');
  const btnMobileMenu = document.getElementById('btn-mobile-menu');
  const btnRailToggle = document.getElementById('btn-rail-toggle');
  const leftRail = document.getElementById('left-rail');
  const mobileDrawer = document.getElementById('mobile-drawer');
  const btnRandom = document.getElementById('btn-random-game');
  const mainGrid = document.getElementById('main-mosaic-grid');
  const padTile = document.getElementById('grid-pad-tile');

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

  function balanceDenseGrid() {
    if (!mainGrid || !padTile) return;
    const cols = getComputedStyle(mainGrid).gridTemplateColumns.split(' ').length;
    if (!cols || cols < 1) return;
    let totalCells = 0;
    const banner = mainGrid.querySelector('.cat-banner-tile');
    if (banner) {
      totalCells += Math.min(cols, parseInt(getComputedStyle(banner).gridColumnEnd.replace('span ', ''), 10) || 4);
    }
    mainGrid.querySelectorAll('.game-tile:not([hidden]):not(.is-pad-tile)').forEach((el) => {
      totalCells += el.classList.contains('is-big') ? 4 : 1;
    });
    const rem = totalCells % cols;
    if (rem === 0) {
      padTile.hidden = true;
    } else {
      const need = cols - rem;
      padTile.hidden = false;
      padTile.style.gridColumn = `span ${need}`;
    }
  }

  if (btnRailToggle && leftRail) {
    btnRailToggle.addEventListener('click', () => {
      const collapsed = leftRail.classList.toggle('is-collapsed');
      btnRailToggle.setAttribute('aria-expanded', String(!collapsed));
      setTimeout(balanceDenseGrid, 200);
    });
  }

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

  let selectedIdx = -1;
  function runSearch(raw) {
    const q = String(raw || '').trim().toLowerCase();
    if (mainGrid) {
      mainGrid.querySelectorAll('.game-tile:not(.is-pad-tile)').forEach((tile) => {
        const hay = `${tile.dataset.title || ''} ${tile.dataset.category || ''}`.toLowerCase();
        tile.hidden = Boolean(q && !hay.includes(q));
      });
      balanceDenseGrid();
    }

    if (searchPop) {
      selectedIdx = -1;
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
          .map((g) => `<a class="search-pop-item" href="${g.href}"><img src="${g.thumb}" alt="${g.title}" width="44" height="44" loading="lazy"><div><strong>${g.title}</strong><div style="font-size:0.72rem;color:#94a3b8;">${g.category}</div></div></a>`)
          .join('');
      }
      searchPop.hidden = false;
    }
  }

  if (searchInput) {
    searchInput.addEventListener('input', (e) => runSearch(e.target.value), { passive: true });
    searchInput.addEventListener('keydown', (e) => {
      if (!searchPop || searchPop.hidden) return;
      const items = searchPop.querySelectorAll('a.search-pop-item');
      if (!items.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        selectedIdx = (selectedIdx + 1) % items.length;
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        selectedIdx = (selectedIdx - 1 + items.length) % items.length;
      } else if (e.key === 'Enter' && selectedIdx >= 0) {
        e.preventDefault();
        items[selectedIdx].click();
        return;
      } else {
        return;
      }
      items.forEach((el, idx) => el.classList.toggle('is-selected', idx === selectedIdx));
    });
    const urlQ = new URLSearchParams(window.location.search).get('q');
    if (urlQ) {
      searchInput.value = urlQ;
      runSearch(urlQ);
    }
  }

  document.querySelectorAll('[data-carousel-dir]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.carouselTarget);
      if (!target) return;
      const dir = Number(btn.dataset.carouselDir) || 1;
      target.scrollBy({ left: dir * 460, behavior: 'smooth' });
    });
  });

  window.addEventListener('resize', balanceDenseGrid, { passive: true });
  balanceDenseGrid();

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
