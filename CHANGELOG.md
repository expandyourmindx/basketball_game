# Changelog

## 0.9.1
- Connected Supabase (`public.plays` table with RLS + `public.leaderboard` view) for persistent contest scoring.
- Added player roster dropdown (`js/leaderboard.js`), `localStorage` persistence, and **Practice (not recorded)** mode.
- Added read-only `stats.html` scoreboard page with date filters, KPI strip, standings splits, recent plays feed, CSV export, superlatives, and honorable mentions.

## 0.9.0
- Hard-edged arcade scoreboard visual restyle:
  - Centralized `:root` theme variables in `css/style.css` (`#111111`, `#F2F2F2`, `#FFB000`, `#8A2BE2`, `#22C55E`, miss chalk at 35%).
  - Loaded Archivo Narrow (700) and DSEG7 Classic scoreboard digits.
  - Top scoreboard strip, hard rectangular meter, solid-fill buttons with `4px` press-in click, slam result labels, and box-score summary card.
  - Removed `border-radius`, gradients, backdrop blur, soft shadows, and UI glows (original Gem Studios splash screen kept per preference).
  - Updated 3D scene to warm flat-shaded hardwood with chalk-white lines and removed fog; aligned in-game FX colors to the palette without modifying `CONFIG`.
