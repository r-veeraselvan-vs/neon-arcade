import datetime
import html
import json
import os
import re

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


def tile_html(g, prefix='', eager=False, extra_cls=''):
    gid = html.escape(g['id'])
    title = html.escape(g['title'])
    cat = html.escape(g['category'])
    href = prefix + html.escape(g['path'])
    t160 = f'{prefix}assets/images/thumbs-160/{gid}.webp'
    t320 = f'{prefix}assets/images/thumbs-320/{gid}.webp'
    load_attr = 'fetchpriority="high" decoding="async"' if eager else 'loading="lazy" decoding="async"'
    cls = ('game-tile ' + extra_cls).strip()
    return f'''<a class="{cls}" href="{href}" data-game-id="{gid}" data-title="{title}" data-category="{cat}">
  <div class="tile-thumb">
    <img src="{t320}" srcset="{t160} 160w, {t320} 320w" sizes="(max-width:480px) 160px, 320px" alt="{title}" width="320" height="180" {load_attr}>
    <div class="tile-play-badge"><span class="tile-play-pill">Play</span></div>
  </div>
  <div class="tile-meta">
    <span class="tile-title">{title}</span>
    <span class="tile-cat">{cat}</span>
  </div>
</a>'''


def chrome_start(prefix, active_slug='home'):
    rail_items = [
        ('home', f'{prefix}index.html', '🏠', 'Home'),
        ('new', f'{prefix}index.html#newly-arrived', '✨', 'New'),
        ('popular', f'{prefix}index.html#popular-now', '🔥', 'Popular'),
    ] + [
        (slug, f'{prefix}categories/{slug}/index.html', icon, name)
        for slug, name, icon, _ in CAT_META
    ]
    rail_html = '\n      '.join(
        f'<a class="rail-link{" is-active" if s == active_slug else ""}" href="{href}"><span class="rail-icon" aria-hidden="true">{ic}</span><span class="rail-label">{nm}</span></a>'
        for s, href, ic, nm in rail_items
    )
    chips_html = '\n      '.join(
        f'<a class="cat-chip{" is-active" if s == active_slug else ""}" href="{href}">{ic} {nm}</a>'
        for s, href, ic, nm in rail_items
    )
    drawer_html = '\n      '.join(
        f'<a class="drawer-link" href="{href}"><span>{ic}</span><span>{nm}</span></a>'
        for _, href, ic, nm in rail_items
    ) + f'\n      <a class="drawer-link" href="{prefix}about/index.html"><span>ℹ️</span><span>About Us</span></a>\n      <a class="drawer-link" href="{prefix}contact/index.html"><span>✉️</span><span>Contact Us</span></a>'

    return f'''<a class="skip-link" href="#main-content">Skip to content</a>
<header class="portal-header">
  <div class="portal-header-inner">
    <div class="header-left">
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
        <a href="{prefix}index.html#popular-now" class="quick-nav-link">Popular</a>
        <a href="{prefix}index.html#newly-arrived" class="quick-nav-link">New</a>
        <a href="{prefix}categories/index.html" class="quick-nav-link">Categories</a>
      </nav>
      <button type="button" class="btn-random" id="btn-random-game" aria-label="Play a random game">🎲 Random</button>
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
  <aside class="left-rail" aria-label="Category navigation">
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
      <p style="color:var(--muted);font-size:0.86rem;margin-top:8px;">{len(GAMES)} free instant-play HTML5 browser games for desktop and mobile.</p>
    </div>
    <div class="footer-col">
      <h3>Games</h3>
      <ul>
        <li><a href="{prefix}index.html">Home</a></li>
        <li><a href="{prefix}index.html#newly-arrived">New</a></li>
        <li><a href="{prefix}index.html#popular-now">Popular</a></li>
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
        <li><a href="{prefix}terms/index.html">Terms &amp; Conditions</a></li>
        <li><a href="{prefix}disclaimer/index.html">Disclaimer</a></li>
      </ul>
    </div>
  </div>
  <div class="footer-copy">
    <span>&copy; {datetime.date.today().year} NEON ARCADE. All rights reserved.</span>
    <span>HTML5 &bull; CSS3 &bull; Vanilla JavaScript</span>
  </div>
</footer>
<script defer src="{prefix}js/portal.js?v=20261221"></script>'''


def build_homepage():
    day_idx = datetime.date.today().toordinal() % len(GAMES)
    hero_lead = GAMES[day_idx]
    hero_side = [GAMES[(day_idx + 1) % len(GAMES)], GAMES[(day_idx + 2) % len(GAMES)]]
    newly = list(reversed(GAMES[-6:]))
    popular = [g for g in GAMES if g.get('featured')][:8]

    cat_rows = []
    for slug, name, icon, _ in CAT_META:
        c_games = [g for g in GAMES if g['category'].lower() == slug]
        tiles = '\n'.join(tile_html(g, '') for g in c_games[:6])
        cat_rows.append(f'''<section class="portal-section" id="cat-{slug}" aria-labelledby="h-{slug}">
      <div class="section-head">
        <h2 id="h-{slug}">{icon} {name} Games ({len(c_games)})</h2>
        <a href="categories/{slug}/index.html" class="show-more-link">Show more &rarr;</a>
      </div>
      <div class="tiles-grid">{tiles}</div>
    </section>''')

    all_tiles = '\n'.join(
        tile_html(g, '', False, 'is-featured-span' if i in (0, 9) else '')
        for i, g in enumerate(GAMES)
    )

    page = f'''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <link rel="preconnect" href="https://www.googletagmanager.com">
{GTM_HEAD}
  <meta name="theme-color" content="#050816">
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
  <link rel="stylesheet" href="css/portal.css?v=20261221">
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
          "target": "{DOMAIN}/?q={{search_term_string}}#all-games",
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
    <section class="hero-strip" aria-label="Featured Spotlight">
      <div class="hero-intro">
        <h1>ENTER THE <span>ARCADE</span></h1>
        <p>Play {len(GAMES)} free HTML5 browser games instantly on phone, tablet, and desktop. Zero downloads, smooth 60 FPS action, and local score saving.</p>
        <div class="hero-actions">
          <a href="{html.escape(hero_lead['path'])}" class="btn-cta btn-cta-primary">Play {html.escape(hero_lead['title'])}</a>
          <a href="#all-games" class="btn-cta btn-cta-secondary">Browse All {len(GAMES)} Games</a>
        </div>
      </div>
      <div class="hero-mosaic">
        {tile_html(hero_lead, '', True, 'is-hero-lead')}
        {tile_html(hero_side[0], '', True)}
        {tile_html(hero_side[1], '', True)}
      </div>
    </section>

    <section class="portal-section" id="newly-arrived" aria-labelledby="h-new">
      <div class="section-head">
        <h2 id="h-new">✨ Newly Arrived</h2>
        <a href="#all-games" class="show-more-link">Show more &rarr;</a>
      </div>
      <div class="tiles-grid">{''.join(tile_html(g, '') for g in newly)}</div>
    </section>

    <section class="portal-section" id="popular-now" aria-labelledby="h-pop">
      <div class="section-head">
        <h2 id="h-pop">🔥 Popular Now</h2>
        <a href="#all-games" class="show-more-link">Show more &rarr;</a>
      </div>
      <div class="tiles-grid">{''.join(tile_html(g, '') for g in popular)}</div>
    </section>

    <div id="categories"></div>
    {''.join(cat_rows)}

    <section class="portal-section" id="all-games" aria-labelledby="h-all">
      <div class="section-head">
        <h2 id="h-all">🎮 All Games (<span id="visible-games-count">{len(GAMES)}</span> / {len(GAMES)})</h2>
        <a href="categories/index.html" class="show-more-link">Browse Categories &rarr;</a>
      </div>
      <div class="tiles-grid" id="all-games-grid">
        {all_tiles}
      </div>
    </section>

    <section class="seo-about-box" aria-labelledby="h-about">
      <h2 id="h-about">About NEON ARCADE — Play Free Browser Games</h2>
      <p>NEON ARCADE brings together {len(GAMES)} original HTML5 mini-games built for instant play in any modern web browser. Whether you enjoy fast <a href="categories/arcade/index.html">Arcade</a> reflex runs, tactical <a href="categories/action/index.html">Action</a> shooters, clever <a href="categories/puzzle/index.html">Puzzle</a> logic boards, high-speed <a href="categories/racing/index.html">Racing</a>, <a href="categories/strategy/index.html">Strategy</a> duels, <a href="categories/adventure/index.html">Adventure</a> platformers, or <a href="categories/casual/index.html">Casual</a> word and trivia games, every title loads cleanly on phones, tablets, and desktops with zero installations or sign-ups.</p>
    </section>
{chrome_end('')}
</body>
</html>
'''
    with open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8') as f:
        f.write(page)


def build_categories():
    # Directory
    dir_cards = '\n'.join(
        f'<a class="game-tile" href="{slug}/index.html"><div class="tile-meta" style="padding:18px;"><span style="font-size:1.6rem;">{icon}</span><span class="tile-title" style="margin-top:6px;">{name} Games</span><span class="tile-cat">{sum(1 for g in GAMES if g["category"].lower() == slug)} Games</span></div></a>'
        for slug, name, icon, _ in CAT_META
    )
    dir_doc = f'''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <link rel="preconnect" href="https://www.googletagmanager.com">
{GTM_HEAD}
  <meta name="theme-color" content="#050816">
  <title>Game Categories – Play Free Online HTML5 Games | NEON ARCADE</title>
  <meta name="description" content="Browse all 7 game categories on NEON ARCADE with {len(GAMES)} free HTML5 browser games across Arcade, Action, Puzzle, Adventure, Racing, Strategy, and Casual.">
  <link rel="canonical" href="{DOMAIN}/categories/">
  <meta property="og:title" content="Game Categories – NEON ARCADE">
  <meta property="og:description" content="Browse all 7 game categories with {len(GAMES)} free HTML5 browser games.">
  <meta property="og:type" content="website">
  <meta property="og:url" content="{DOMAIN}/categories/">
  <meta property="og:image" content="{DOMAIN}/assets/images/neon-drop.webp">
  <link rel="icon" type="image/svg+xml" href="../assets/icons/favicon.svg">
  <link rel="stylesheet" href="../css/portal.css?v=20261221">
</head>
<body>
{GTM_BODY}
{chrome_start('../', 'categories')}
    <section class="content-card" style="margin-bottom:20px;">
      <h1>All Game Categories</h1>
      <p>Explore {len(GAMES)} free HTML5 browser games organized across 7 genres. Pick a category below to jump straight into instant play.</p>
    </section>
    <div class="tiles-grid">{dir_cards}</div>
{chrome_end('../')}
</body>
</html>
'''
    os.makedirs(os.path.join(ROOT, 'categories'), exist_ok=True)
    with open(os.path.join(ROOT, 'categories', 'index.html'), 'w', encoding='utf-8') as f:
        f.write(dir_doc)

    for slug, name, icon, desc in CAT_META:
        c_games = [g for g in GAMES if g['category'].lower() == slug]
        tiles = '\n'.join(tile_html(g, '../../') for g in c_games)
        doc = f'''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <link rel="preconnect" href="https://www.googletagmanager.com">
{GTM_HEAD}
  <meta name="theme-color" content="#050816">
  <title>{name} Games – Play Free Online | NEON ARCADE</title>
  <meta name="description" content="{html.escape(desc)}">
  <link rel="canonical" href="{DOMAIN}/categories/{slug}/">
  <meta property="og:title" content="{name} Games – Play Free Online | NEON ARCADE">
  <meta property="og:description" content="{html.escape(desc)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="{DOMAIN}/categories/{slug}/">
  <meta property="og:image" content="{DOMAIN}/assets/images/neon-drop.webp">
  <link rel="icon" type="image/svg+xml" href="../../assets/icons/favicon.svg">
  <link rel="stylesheet" href="../../css/portal.css?v=20261221">
  <script type="application/ld+json">
  {{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{{"@type":"ListItem","position":1,"name":"Home","item":"{DOMAIN}/"}},{{"@type":"ListItem","position":2,"name":"Categories","item":"{DOMAIN}/categories/"}},{{"@type":"ListItem","position":3,"name":"{name} Games","item":"{DOMAIN}/categories/{slug}/"}}]}}
  </script>
</head>
<body>
{GTM_BODY}
{chrome_start('../../', slug)}
    <section class="content-card" style="margin-bottom:20px;">
      <p style="font-size:0.78rem;color:var(--cyan);font-weight:700;margin-bottom:6px;"><a href="../../index.html">Home</a> &rsaquo; <a href="../index.html">Categories</a> &rsaquo; {name}</p>
      <h1>{icon} {name} Games ({len(c_games)})</h1>
      <p>{html.escape(desc)}</p>
    </section>
    <div class="tiles-grid">{tiles}</div>
{chrome_end('../../')}
</body>
</html>
'''
        os.makedirs(os.path.join(ROOT, 'categories', slug), exist_ok=True)
        with open(os.path.join(ROOT, 'categories', slug, 'index.html'), 'w', encoding='utf-8') as f:
            f.write(doc)


def fix_existing_pages():
    # Fix 41 index.html canonicals & remove 28 dead neon-25d asset tags
    fixed_canon = 0
    fixed_25d = 0
    for r, _, files in os.walk(ROOT):
        if '.git' in r.split(os.sep):
            continue
        for fn in files:
            if not fn.endswith('.html'):
                continue
            fp = os.path.join(r, fn)
            txt = open(fp, 'r', encoding='utf-8', errors='ignore').read()
            orig = txt

            # Normalize canonicals ending in /index.html -> /
            txt = re.sub(
                r'(<link\s+rel=["\']canonical["\']\s+href=["\']https://playneonarcade\.in/[^"\']*?)/index\.html(["\'])',
                r'\1/\2',
                txt,
                flags=re.I,
            )
            # Remove dead neon-25d.css and neon-25d-enhance.js tags
            txt = re.sub(r'[ \t]*<link[^>]+neon-25d\.css[^>]*>\r?\n?', '', txt, flags=re.I)
            txt = re.sub(r'[ \t]*<script[^>]+neon-25d-enhance\.js[^>]*></script>\r?\n?', '', txt, flags=re.I)

            if txt != orig:
                if 'neon-25d' in orig and 'neon-25d' not in txt:
                    fixed_25d += 1
                if '/index.html' in orig and '/index.html' not in re.findall(r'rel=["\']canonical["\']\s+href=["\']([^"\']+)', txt):
                    fixed_canon += 1
                with open(fp, 'w', encoding='utf-8') as f:
                    f.write(txt)
    print(f'Fixed canonicals: {fixed_canon}, removed dead neon-25d tags: {fixed_25d}')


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
        f'''  <url>\n    <loc>{u}</loc>\n    <lastmod>{today}</lastmod>\n    <changefreq>{cf}</changefreq>\n    <priority>{pr}</priority>\n  </url>'''
        for u, cf, pr in urls
    )
    xml_out = f'''<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
{entries}
</urlset>
'''
    with open(os.path.join(ROOT, 'sitemap.xml'), 'w', encoding='utf-8') as f:
        f.write(xml_out)
    print(f'Generated sitemap.xml with {len(urls)} URLs')


def main():
    build_homepage()
    build_categories()
    fix_existing_pages()
    build_sitemap()
    print(f'Build complete for {len(GAMES)} games!')


if __name__ == '__main__':
    main()
