# NEON ARCADE — Phase 1 Baseline Audit

Date: 2026-12-21  
Target: `C:\Users\Infovenz\.antigravity\minigames\common` (`https://playneonarcade.in`)  
Total HTML Pages Audited: **65** (Homepage, 8 Category pages, 5 Info pages, 404, 50 Game pages)

---

## Summary Table

| Area | Check | Baseline Status | Measured Findings |
|---|---|---|---|
| **A. Links** | Broken CSS/JS assets | **FAIL** | **28** older game pages reference missing `../../assets/css/neon-25d.css` and `../../assets/js/neon-25d-enhance.js` (`404`) |
| **A. Links** | Broken internal page links | **PASS** | `0` broken local HTML links across `index.html`, `categories/`, info pages, and `games/` |
| **A. Links** | `workers.dev` / `http://` links | **FAIL** | `http://` links: `0`; `workers.dev` found in `index.html` JSON-LD `sameAs` (`contact/index.html` also links to portfolio as intended) |
| **B. SEO** | Unique `<title>` & `<meta description>` | **PASS** | `0` duplicate titles across all 65 pages |
| **B. SEO** | Canonical URLs (`https://playneonarcade.in/<path>/`) | **FAIL** | **41** pages use `.../index.html` in `<link rel="canonical">` instead of trailing-slash `/` |
| **B. SEO** | `<h1>`, `og:` tags, `viewport`, no `noindex` | **PASS** | `missing_h1=0`, `noindex_pages=0` (excluding `404.html`) |
| **B. SEO** | `GTM-WHTCGV25` exactly twice per page | **PASS** | `gtm_issues=0` across all 65 HTML pages |
| **B. SEO** | Games visible in raw HTML without JS | **FAIL** | Only `1` game link in raw `index.html`; remaining 49 games require `app.min.js` |
| **B. SEO** | `sitemap.xml` & `robots.txt` | **PASS** | `64` valid `https://playneonarcade.in/...` URLs; `robots.txt` allows `/` with `Sitemap:` line |
| **C. AdSense** | 5 Policy pages + footer links | **PASS** | About, Contact, Privacy, Terms, Disclaimer exist and are linked from footers |
| **C. AdSense** | `.htaccess` HTTPS/non-www 301 + 404 + old redirects | **PASS** | Combined HTTPS + non-www 301 rule, `ErrorDocument 404`, and `orb-link`/`neon-hill-racer` 301s present |
| **C. AdSense** | No intrusive popups / autoplay sound | **PASS** | `0` auto-opening modals or autoplay audio |
| **D. Performance** | Lighthouse Mobile & Desktop | **NOT RUN** | `lighthouse` CLI is not installed in the local environment |
| **D. Performance** | Homepage static payload (`index.html` + `style.css` + `app.min.js`) | **MEASURED** | `index.html`: 14.5 KB, `style.css`: 31.2 KB, `app.min.js`: 19.7 KB (total ~65.4 KB raw) |
