import datetime
import html
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOMAIN = 'https://playneonarcade.in'

with open(os.path.join(ROOT, 'games.json'), 'r', encoding='utf-8') as f:
    GAMES = json.load(f)

CAT_META = [
    ('arcade', 'Arcade', '🕹️', 'Play free online Arcade games on NEON ARCADE! Fast-paced reflex challenges, endless runners, brick breakers, and classic browser action on desktop and mobile.'),
    ('action', 'Action', '⚡', 'Play free online Action games on NEON ARCADE! Dodge lasers, battle waves of enemies, pull off ricochet shots, and test your reflexes right in your browser.'),
    ('puzzle', 'Puzzle', '🧩', 'Play free online Puzzle games on NEON ARCADE! Solve logic grids, connect neon circuits, match gems, and master brain-teasing HTML5 challenges with zero downloads.'),
    ('adventure', 'Adventure', '🧭', 'Play free online Adventure games on NEON ARCADE! Explore cyber worlds, leap across platforms, dodge traps, and unlock new stages in your browser.'),
    ('racing', 'Racing', '🏎️', 'Play free online Racing games on NEON ARCADE! Drift through neon highways, weave past traffic, and chase high speeds instantly on desktop and mobile.'),
    ('strategy', 'Strategy', '♟️', 'Play free online Strategy games on NEON ARCADE! Command neon artillery, build towers, outsmart AI rivals, and conquer tactical browser battles.'),
    ('casual', 'Casual', '🎯', 'Play free online Casual games on NEON ARCADE! Enjoy quick survey trivia, virtual pet care, board classics, and relaxing browser games anywhere.'),
]

GTM_HEAD = '''<!-- Google Tag Manager -->
<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','GTM-WHTCGV25');</script>
<!-- End Google Tag Manager -->
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5193648855010173"
     crossorigin="anonymous"></script>'''

GTM_BODY = '''<!-- Google Tag Manager (noscript) -->
<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-WHTCGV25"
height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
<!-- End Google Tag Manager (noscript) -->'''


def card_html(g, prefix='', eager=False, order=0):
    gid = html.escape(g['id'])
    title = html.escape(g['title'])
    cat = html.escape(g['category'])
    diff = html.escape(g.get('difficulty', 'Medium'))
    href = prefix + html.escape(g['path'])
    t160 = f'{prefix}assets/images/thumbs-160/{gid}.webp'
    t320 = f'{prefix}assets/images/thumbs-320/{gid}.webp'
    load_attr = 'fetchpriority="high" decoding="async"' if eager else 'loading="lazy" decoding="async"'
    return f'''<a class="game-card" href="{href}" data-game-id="{gid}" data-title="{title}" data-category="{cat}" data-diff="{diff}" data-order="{order}">
  <div class="card-thumb">
    <img src="{t320}" srcset="{t160} 160w, {t320} 320w" sizes="(max-width:480px) 160px, 320px" alt="{title}" width="320" height="180" {load_attr}>
    <div class="card-play-hover" aria-hidden="true"><span class="card-play-icon">&#9654;</span></div>
  </div>
  <div class="card-body">
    <span class="card-title">{title}</span>
    <span class="card-cat">{cat}</span>
  </div>
</a>'''


def chrome_start(prefix, active_slug='home'):
    top_items = [
        ('home', f'{prefix}index.html', '🏠', 'Home'),
        ('new', f'{prefix}index.html#new-games', '✨', 'New'),
        ('popular', f'{prefix}index.html#popular-games', '🔥', 'Popular'),
    ]
    cat_items = [
        (slug, f'{prefix}categories/{slug}/index.html', icon, name)
        for slug, name, icon, _ in CAT_META
    ]
    rail_html = '\n      '.join(
        f'<a class="rail-link{" is-active" if s == active_slug else ""}" href="{href}"><span class="rail-icon" aria-hidden="true">{ic}</span><span class="rail-label">{nm}</span></a>'
        for s, href, ic, nm in top_items
    ) + '\n      <div class="rail-divider" role="separator"></div>\n      ' + '\n      '.join(
        f'<a class="rail-link{" is-active" if s == active_slug else ""}" href="{href}"><span class="rail-icon" aria-hidden="true">{ic}</span><span class="rail-label">{nm}</span></a>'
        for s, href, ic, nm in cat_items
    )
    chips_html = '\n      '.join(
        f'<a class="cat-chip{" is-active" if s == active_slug else ""}" href="{href}">{ic} {nm}</a>'
        for s, href, ic, nm in (top_items + cat_items)
    )
    drawer_html = '\n      '.join(
        f'<a class="drawer-link" href="{href}"><span>{ic}</span><span>{nm}</span></a>'
        for _, href, ic, nm in (top_items + cat_items)
    ) + f'\n      <a class="drawer-link" href="{prefix}about/index.html"><span>ℹ️</span><span>About Us</span></a>\n      <a class="drawer-link" href="{prefix}contact/index.html"><span>✉️</span><span>Contact Us</span></a>'

    return f'''<a class="skip-link" href="#main-content">Skip to content</a>
<header class="portal-header">
  <div class="portal-header-inner">
    <div class="header-left">
      <button type="button" class="icon-toggle-btn" id="btn-rail-toggle" aria-label="Toggle sidebar" aria-expanded="true" aria-controls="left-rail">☰</button>
      <button type="button" class="icon-toggle-btn" id="btn-mobile-menu" aria-label="Open menu" aria-expanded="false" aria-controls="mobile-drawer">☰</button>
      <a href="{prefix}index.html" class="brand-logo" aria-label="NEON ARCADE Home">
        <span class="brand-mark" aria-hidden="true">N</span>
        <span class="brand-text">
          <span class="brand-name">NEON <span>ARCADE</span></span>
          <span class="brand-tag">PLAY. COMPETE. REPEAT.</span>
        </span>
      </a>
    </div>
    <div class="header-search-wrap" id="header-search-wrap" role="search">
      <label for="header-search-input" class="sr-only">Search games</label>
      <svg class="header-search-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><line x1="16.5" y1="16.5" x2="21" y2="21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
      <input type="search" id="header-search-input" class="header-search-input" placeholder="Search {len(GAMES)} games..." autocomplete="off">
      <div class="search-results-pop" id="search-results-pop" hidden></div>
    </div>
    <div class="header-right">
      <button type="button" class="icon-toggle-btn" id="btn-mobile-search" aria-label="Search games">🔍</button>
      <nav class="header-quick-links" aria-label="Quick Links">
        <a href="{prefix}index.html" class="quick-nav-link">Home</a>
        <a href="{prefix}index.html#new-games" class="quick-nav-link">New Games</a>
        <a href="{prefix}index.html#popular-games" class="quick-nav-link">Popular Games</a>
        <a href="{prefix}categories/index.html" class="quick-nav-link">Categories</a>
      </nav>
      <button type="button" class="btn-random" id="btn-random-game" aria-label="Play a random game">Random Game</button>
    </div>
  </div>
</header>
<div class="mobile-drawer" id="mobile-drawer" hidden>
      {drawer_html}
</div>
<nav class="mobile-cat-bar" aria-label="Category quick navigation">
      {chips_html}
</nav>
<div class="portal-layout">
  <aside class="left-rail" id="left-rail" aria-label="Category navigation">
      {rail_html}
  </aside>
  <main class="portal-main" id="main-content">'''


def chrome_end(prefix):
    return f'''  </main>
</div>
<footer class="portal-footer">
  <div class="footer-inner">
    <div>
      <div class="brand-logo">
        <span class="brand-mark" aria-hidden="true">N</span>
        <span class="brand-text">
          <span class="brand-name">NEON <span>ARCADE</span></span>
          <span class="brand-tag">PLAY. COMPETE. REPEAT.</span>
        </span>
      </div>
      <p style="color:var(--muted);font-size:0.85rem;margin-top:8px;">{len(GAMES)} free HTML5 browser games built for instant play on desktop and mobile.</p>
    </div>
    <div class="footer-col">
      <h3>Game</h3>
      <ul>
        <li><a href="{prefix}index.html">Home</a></li>
        <li><a href="{prefix}index.html#new-games">New Games</a></li>
        <li><a href="{prefix}index.html#popular-games">Popular Games</a></li>
        <li><a href="{prefix}index.html#all-games">All Games</a></li>
        <li><a href="{prefix}categories/index.html">Categories</a></li>
      </ul>
    </div>
    <div class="footer-col">
      <h3>Company</h3>
      <ul>
        <li><a href="{prefix}about/index.html">About Us</a></li>
        <li><a href="{prefix}contact/index.html">Contact Us</a></li>
      </ul>
    </div>
    <div class="footer-col">
      <h3>Legal</h3>
      <ul>
        <li><a href="{prefix}privacy-policy/index.html">Privacy Policy</a></li>
        <li><a href="{prefix}terms/index.html">Terms of Use</a></li>
        <li><a href="{prefix}disclaimer/index.html">Disclaimer</a></li>
      </ul>
    </div>
  </div>
  <div class="footer-copy">
    <span>&copy; {datetime.date.today().year} NEON ARCADE. All rights reserved.</span>
    <span>HTML5 &bull; CSS3 &bull; Vanilla JavaScript</span>
  </div>
</footer>
<script defer src="{prefix}js/portal.js?v=20261221c"></script>'''


def build_homepage():
    featured = [g for g in reversed(GAMES) if g.get('featured')][:4]
    popular = [g for g in GAMES if g.get('featured')][:6]
    newest = list(reversed(GAMES[-6:]))

    cat_tiles = '\n'.join(
        f'<a class="cat-tile" href="categories/{slug}/index.html"><span class="cat-tile-icon" aria-hidden="true">{icon}</span><div><span class="cat-tile-name">{name}</span><span class="cat-tile-count">{sum(1 for g in GAMES if g["category"].lower() == slug)} Games</span></div></a>'
        for slug, name, icon, _ in CAT_META
    )

    filter_pills = '<button type="button" class="filter-pill is-active" data-cat="All">All (' + str(len(GAMES)) + ')</button>' + ''.join(
        f'<button type="button" class="filter-pill" data-cat="{name}">{name}</button>'
        for _, name, _, _ in CAT_META
    )

    all_cards = '\n'.join(card_html(g, '', eager=False, order=i) for i, g in enumerate(GAMES))

    page = f'''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <link rel="preconnect" href="https://www.googletagmanager.com">
{GTM_HEAD}
  <meta name="theme-color" content="#080B14">
  <title>NEON ARCADE — Play {len(GAMES)} Free Online HTML5 Browser Games</title>
  <meta name="description" content="Play {len(GAMES)} free online HTML5 browser games on NEON ARCADE! Instant Action, Puzzle, Racing, Strategy, and Arcade games on desktop and mobile with zero downloads.">
  <link rel="canonical" href="{DOMAIN}/">
  <meta property="og:title" content="NEON ARCADE — Play Free Online HTML5 Browser Games">
  <meta property="og:description" content="Discover {len(GAMES)} addictive HTML5 browser games. Play instantly on desktop and mobile.">
  <meta property="og:type" content="website">
  <meta property="og:url" content="{DOMAIN}/">
  <meta property="og:site_name" content="Play Neon Arcade">
  <meta property="og:image" content="{DOMAIN}/assets/images/neon-drop.webp">
  <link rel="icon" type="image/svg+xml" href="assets/icons/favicon.svg">
  <link rel="stylesheet" href="css/portal.css?v=20261221c">
  <script type="application/ld+json">
  {{
    "@context": "https://schema.org",
    "@graph": [
      {{
        "@type": "Organization",
        "name": "Play Neon Arcade",
        "url": "{DOMAIN}/",
        "logo": "{DOMAIN}/assets/icons/favicon.svg"
      }},
      {{
        "@type": "WebSite",
        "name": "Play Neon Arcade",
        "url": "{DOMAIN}/",
        "potentialAction": {{
          "@type": "SearchAction",
          "target": "{DOMAIN}/?q={{search_term_string}}",
          "query-input": "required name=search_term_string"
        }}
      }}
    ]
  }}
  </script>
</head>
<body>
{GTM_BODY}
{chrome_start('', 'home')}
    <section class="hero-minimal" aria-label="Welcome">
      <h1>Your Next Favourite <span>Game</span> Starts Here.</h1>
      <p>Discover free online games, challenge yourself, and play instantly. No downloads. Just pure gaming.</p>
      <div class="hero-bar">
        <label for="hero-search-input" class="sr-only">Search games</label>
        <input type="search" id="hero-search-input" class="hero-search-input" placeholder="Search {len(GAMES)} games by name or genre..." autocomplete="off">
        <a href="#all-games" class="btn-primary-min">Explore Games</a>
      </div>
    </section>

    <section class="portal-section" id="featured-games" aria-labelledby="h-featured">
      <div class="section-head">
        <h2 id="h-featured">Featured Games</h2>
        <a href="#all-games" class="section-link">View All &rarr;</a>
      </div>
      <div class="featured-grid">
        {''.join(card_html(g, '', eager=True, order=i) for i, g in enumerate(featured))}
      </div>
    </section>

    <section class="portal-section" id="popular-games" aria-labelledby="h-popular">
      <div class="section-head">
        <h2 id="h-popular">Popular Games</h2>
        <a href="#all-games" class="section-link">Explore Library &rarr;</a>
      </div>
      <div class="cards-grid">
        {''.join(card_html(g, '', eager=False, order=i) for i, g in enumerate(popular))}
      </div>
    </section>

    <section class="portal-section" id="categories" aria-labelledby="h-categories">
      <div class="section-head">
        <h2 id="h-categories">Browse Categories</h2>
        <a href="categories/index.html" class="section-link">All Categories &rarr;</a>
      </div>
      <div class="cat-cards-grid">
        {cat_tiles}
      </div>
    </section>

    <section class="portal-section" id="new-games" aria-labelledby="h-new">
      <div class="section-head">
        <h2 id="h-new">New Games</h2>
        <a href="#all-games" class="section-link">See All &rarr;</a>
      </div>
      <div class="carousel-row">
        {''.join(card_html(g, '', eager=False, order=i) for i, g in enumerate(newest))}
      </div>
    </section>

    <section class="portal-section" id="all-games" aria-labelledby="h-all">
      <div class="section-head">
        <h2 id="h-all">All Games (<span id="visible-games-count">{len(GAMES)}</span> / {len(GAMES)})</h2>
        <div class="library-controls">
          <label for="all-games-sort" class="sr-only">Sort games</label>
          <select id="all-games-sort" class="sort-select">
            <option value="default">Sort: Featured</option>
            <option value="az">Name: A &rarr; Z</option>
            <option value="za">Name: Z &rarr; A</option>
            <option value="diff">Difficulty: Easy &rarr; Hard</option>
          </select>
        </div>
      </div>
      <div class="filter-pills" id="all-games-filters" role="group" aria-label="Filter by category">
        {filter_pills}
      </div>
      <div class="cards-grid" id="all-games-grid">
        {all_cards}
      </div>
    </section>

    <section class="seo-about-box" aria-labelledby="h-about">
      <h2 id="h-about">About NEON ARCADE — Free Online HTML5 Games</h2>
      <p>NEON ARCADE lets you play {len(GAMES)} original HTML5 browser games instantly on desktop, tablet, and mobile with zero downloads. Browse <a href="categories/arcade/index.html">Arcade</a>, <a href="categories/action/index.html">Action</a>, <a href="categories/puzzle/index.html">Puzzle</a>, <a href="categories/racing/index.html">Racing</a>, <a href="categories/strategy/index.html">Strategy</a>, <a href="categories/adventure/index.html">Adventure</a>, and <a href="categories/casual/index.html">Casual</a> titles with responsive controls and local high-score saving.</p>
    </section>
{chrome_end('')}
</body>
</html>
'''
    with open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8') as f:
        f.write(page)


def build_categories():
    dir_cards = '\n'.join(
        f'<a class="cat-tile" href="{slug}/index.html"><span class="cat-tile-icon" aria-hidden="true">{icon}</span><div><span class="cat-tile-name">{name} Games</span><span class="cat-tile-count">{sum(1 for g in GAMES if g["category"].lower() == slug)} Games</span></div></a>'
        for slug, name, icon, _ in CAT_META
    )
    dir_doc = f'''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <link rel="preconnect" href="https://www.googletagmanager.com">
{GTM_HEAD}
  <meta name="theme-color" content="#080B14">
  <title>Game Categories – Play Free Online HTML5 Games | NEON ARCADE</title>
  <meta name="description" content="Browse all 7 game categories on NEON ARCADE with {len(GAMES)} free HTML5 browser games across Arcade, Action, Puzzle, Adventure, Racing, Strategy, and Casual.">
  <link rel="canonical" href="{DOMAIN}/categories/">
  <meta property="og:title" content="Game Categories – NEON ARCADE">
  <meta property="og:description" content="Browse all 7 game categories with {len(GAMES)} free HTML5 browser games.">
  <meta property="og:type" content="website">
  <meta property="og:url" content="{DOMAIN}/categories/">
  <meta property="og:image" content="{DOMAIN}/assets/images/neon-drop.webp">
  <link rel="icon" type="image/svg+xml" href="../assets/icons/favicon.svg">
  <link rel="stylesheet" href="../css/portal.css?v=20261221c">
</head>
<body>
{GTM_BODY}
{chrome_start('../', 'categories')}
    <section class="content-card" style="margin-top:0;margin-bottom:24px;">
      <h1>Game Categories</h1>
      <p>Browse all {len(GAMES)} free HTML5 browser games organized across 7 genres.</p>
    </section>
    <div class="cat-cards-grid">{dir_cards}</div>
{chrome_end('../')}
</body>
</html>
'''
    os.makedirs(os.path.join(ROOT, 'categories'), exist_ok=True)
    with open(os.path.join(ROOT, 'categories', 'index.html'), 'w', encoding='utf-8') as f:
        f.write(dir_doc)

    for slug, name, icon, desc in CAT_META:
        c_games = [g for g in GAMES if g['category'].lower() == slug]
        cards = '\n'.join(card_html(g, '../../', eager=(i < 4), order=i) for i, g in enumerate(c_games))
        doc = f'''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <link rel="preconnect" href="https://www.googletagmanager.com">
{GTM_HEAD}
  <meta name="theme-color" content="#080B14">
  <title>{name} Games – Play Free Online | NEON ARCADE</title>
  <meta name="description" content="{html.escape(desc)}">
  <link rel="canonical" href="{DOMAIN}/categories/{slug}/">
  <meta property="og:title" content="{name} Games – Play Free Online | NEON ARCADE">
  <meta property="og:description" content="{html.escape(desc)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="{DOMAIN}/categories/{slug}/">
  <meta property="og:image" content="{DOMAIN}/assets/images/neon-drop.webp">
  <link rel="icon" type="image/svg+xml" href="../../assets/icons/favicon.svg">
  <link rel="stylesheet" href="../../css/portal.css?v=20261221c">
  <script type="application/ld+json">
  {{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{{"@type":"ListItem","position":1,"name":"Home","item":"{DOMAIN}/"}},{{"@type":"ListItem","position":2,"name":"Categories","item":"{DOMAIN}/categories/"}},{{"@type":"ListItem","position":3,"name":"{name} Games","item":"{DOMAIN}/categories/{slug}/"}}]}}
  </script>
</head>
<body>
{GTM_BODY}
{chrome_start('../../', slug)}
    <section class="content-card" style="margin-top:0;margin-bottom:24px;">
      <p style="font-size:0.78rem;color:var(--accent);font-weight:600;margin-bottom:6px;"><a href="../../index.html">Home</a> &rsaquo; <a href="../index.html">Categories</a> &rsaquo; {name}</p>
      <h1>{icon} {name} Games ({len(c_games)})</h1>
      <p>{html.escape(desc)}</p>
    </section>
    <div class="cards-grid">{cards}</div>
{chrome_end('../../')}
</body>
</html>
'''
        os.makedirs(os.path.join(ROOT, 'categories', slug), exist_ok=True)
        with open(os.path.join(ROOT, 'categories', slug, 'index.html'), 'w', encoding='utf-8') as f:
            f.write(doc)


def build_sitemap():
    today = datetime.date.today().isoformat()
    urls = [
        (f'{DOMAIN}/', 'daily', '1.0'),
        (f'{DOMAIN}/categories/', 'weekly', '0.9'),
    ]
    for slug, _, _, _ in CAT_META:
        urls.append((f'{DOMAIN}/categories/{slug}/', 'weekly', '0.85'))
    for info in ['about', 'contact', 'privacy-policy', 'terms', 'disclaimer']:
        urls.append((f'{DOMAIN}/{info}/', 'monthly', '0.6'))
    for g in GAMES:
        urls.append((f'{DOMAIN}/games/{g["id"]}/', 'monthly', '0.8'))
    entries = '\n'.join(
        f'  <url>\n    <loc>{u}</loc>\n    <lastmod>{today}</lastmod>\n    <changefreq>{cf}</changefreq>\n    <priority>{pr}</priority>\n  </url>'
        for u, cf, pr in urls
    )
    with open(os.path.join(ROOT, 'sitemap.xml'), 'w', encoding='utf-8') as f:
        f.write(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{entries}\n</urlset>\n')


def main():
    build_homepage()
    build_categories()
    build_sitemap()
    print(f'Minimalist build complete for {len(GAMES)} games!')


if __name__ == '__main__':
    main()
