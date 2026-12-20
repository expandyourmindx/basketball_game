# Carnival Free Throw (`v0.9.0`)

A lightweight 3D basketball free throw game built with plain HTML, CSS, ES modules, and Three.js (loaded via CDN import map). No build step required—ready for GitHub Pages or any static server.

## Run Locally

Because ES modules require HTTP(S), serve the folder with any static file server:

```bash
# Python 3
python -m http.server 8000

# or Node.js
npx serve .
```

Then open `http://localhost:8000` in your browser.

## Folder Layout

```text
index.html          Markup, Three.js import map, module entrypoint
css/style.css       Layout, HUD, timing meter, overlays, tuning panel styles
js/config.js        All tunable game, scene, and FX constants
js/main.js          Bootstrap, time-based game loop, state machine
js/scene.js         Three.js setup, carnival booth, hoop, net, basketball
js/meter.js         Timing meter DOM, zones, sweep, drift, timestamp sampling
js/input.js         Pointer tap vs. flick detection (uses event.timeStamp)
js/outcomes.js      Parameterized shot arcs, net jiggle, camera shake, haptics
js/scoring.js       Round state, bonus unlock, and score math
js/hud.js           Splash, start screen, score HUD, result pop, bonus banner, summary
js/audio.js         Web Audio synthesizer (playSound) and mute toggle
js/fx.js            Meter slice streaks, rim/net glow, screen flash, sparkles
js/tuning.js        Dev-only live tuning panel and FPS/stop debug readout
```

## Dev Mode (`?dev=1`)

The tuning panel (gear button) and debug readout (`Stop | outcome | FPS`) are hidden for players by default. To enable them, append `?dev=1` to the URL:

```text
http://localhost:8000/?dev=1
```
