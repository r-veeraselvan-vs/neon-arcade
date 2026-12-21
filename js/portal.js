(() => {
  'use strict';

  const searchWrap = document.getElementById('header-search-wrap');
  const searchInput = document.getElementById('header-search-input');
  const heroSearch = document.getElementById('hero-search-input');
  const searchPop = document.getElementById('search-results-pop');
  const btnMobileSearch = document.getElementById('btn-mobile-search');
  const btnMobileMenu = document.getElementById('btn-mobile-menu');
  const btnRailToggle = document.getElementById('btn-rail-toggle');
  const leftRail = document.getElementById('left-rail');
  const mobileDrawer = document.getElementById('mobile-drawer');
  const btnRandom = document.getElementById('btn-random-game');
  const allGrid = document.getElementById('all-games-grid');
  const countEl = document.getElementById('visible-games-count');
  const sortSel = document.getElementById('all-games-sort');
  const filterBar = document.getElementById('all-games-filters');

  let activeCat = 'All';
  let activeQuery = '';

  const uniqueGames = [];
  const seen = new Set();
  document.querySelectorAll('#all-games-grid .game-card[data-game-id], .cards-grid .game-card[data-game-id]').forEach((el) => {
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

  if (btnRailToggle && leftRail) {
    btnRailToggle.addEventListener('click', () => {
      const collapsed = leftRail.classList.toggle('is-collapsed');
      btnRailToggle.setAttribute('aria-expanded', String(!collapsed));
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

  function applyLibraryFilters() {
    if (!allGrid) return;
    const q = activeQuery.trim().toLowerCase();
    let visible = 0;
    allGrid.querySelectorAll('.game-card').forEach((card) => {
      const cat = card.dataset.category || '';
      const title = (card.dataset.title || '').toLowerCase();
      const matchCat = activeCat === 'All' || cat.toLowerCase() === activeCat.toLowerCase();
      const matchQ = !q || title.includes(q) || cat.toLowerCase().includes(q);
      const show = matchCat && matchQ;
      card.hidden = !show;
      if (show) visible++;
    });
    if (countEl) countEl.textContent = String(visible);
  }

  if (filterBar) {
    filterBar.querySelectorAll('.filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCat = btn.dataset.cat || 'All';
        filterBar.querySelectorAll('.filter-pill').forEach((b) => b.classList.toggle('is-active', b === btn));
        applyLibraryFilters();
      });
    });
  }

  if (sortSel && allGrid) {
    sortSel.addEventListener('change', () => {
      const cards = Array.from(allGrid.querySelectorAll('.game-card'));
      const mode = sortSel.value;
      const diffRank = { easy: 1, medium: 2, hard: 3 };
      cards.sort((a, b) => {
        if (mode === 'az') return (a.dataset.title || '').localeCompare(b.dataset.title || '');
        if (mode === 'za') return (b.dataset.title || '').localeCompare(a.dataset.title || '');
        if (mode === 'diff') return (diffRank[(a.dataset.diff || '').toLowerCase()] || 2) - (diffRank[(b.dataset.diff || '').toLowerCase()] || 2);
        return Number(a.dataset.order || 0) - Number(b.dataset.order || 0);
      });
      cards.forEach((c) => allGrid.appendChild(c));
    });
  }

  let selectedIdx = -1;
  function handleSearchInput(raw, showDropdown) {
    activeQuery = String(raw || '');
    if (searchInput && searchInput.value !== activeQuery) searchInput.value = activeQuery;
    if (heroSearch && heroSearch.value !== activeQuery) heroSearch.value = activeQuery;
    applyLibraryFilters();

    if (searchPop && showDropdown) {
      selectedIdx = -1;
      const q = activeQuery.trim().toLowerCase();
      if (!q) {
        searchPop.hidden = true;
        searchPop.innerHTML = '';
        return;
      }
      const hits = uniqueGames.filter((g) => g.title.toLowerCase().includes(q) || g.category.toLowerCase().includes(q)).slice(0, 7);
      searchPop.innerHTML = hits.length
        ? hits.map((g) => `<a class="search-pop-item" href="${g.href}"><img src="${g.thumb}" alt="${g.title}" width="56" height="32" loading="lazy"><div><strong>${g.title}</strong><div style="font-size:0.72rem;color:#98A2B3;">${g.category}</div></div></a>`).join('')
        : '<div class="search-pop-item"><span>No matching games found</span></div>';
      searchPop.hidden = false;
    }
  }

  if (searchInput) {
    searchInput.addEventListener('input', (e) => handleSearchInput(e.target.value, true), { passive: true });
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
      } else return;
      items.forEach((el, idx) => el.classList.toggle('is-selected', idx === selectedIdx));
    });
  }

  if (heroSearch) {
    heroSearch.addEventListener('input', (e) => handleSearchInput(e.target.value, false), { passive: true });
  }

  const urlQ = new URLSearchParams(window.location.search).get('q');
  if (urlQ) handleSearchInput(urlQ, false);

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
