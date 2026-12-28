# Rail Rush — 3D Endless Runner

A zero-dependency Subway Surfers-inspired 3D endless runner built with WebGL 1.0, procedural canvas textures, and Web Audio API sound effects.

## How to Play
1. Double-click `start-game.bat` (requires Python 3), **or** run from this folder:
   ```powershell
   python -m http.server 8765 --bind 127.0.0.1
   ```
2. Open `http://127.0.0.1:8765` in your browser.

## Controls
- **Switch Lanes**: `←` / `→`, `A` / `D`, or swipe left/right
- **Jump**: `↑`, `W`, `Space`, or swipe up
- **Roll / Fast-Fall**: `↓`, `S`, or swipe down
- **Hoverboard (Crash Shield)**: `H`, `E`, `Shift`, double-tap `Space`, double-tap screen, or click the board button
- **Pause**: `P` or `Esc`
- **Mute Audio**: `M`

## Folder Structure
- `index.html` — App entry point & HUD/menu/shop overlays
- `style.css` — Sky backdrop, HUD & modal styles
- `start-game.bat` — One-click Windows launcher
- `js/renderer.js` — Custom WebGL 1.0 3D engine
- `js/textures.js` — Procedural track, train, wall, hazard, ramp & shadow textures
- `js/entities.js` — Runner, Inspector & dog, trains, barriers, coins, power-ups & gantries
- `js/world.js` — Procedural solvable wave & scenery generator
- `js/game.js` — Physics, collision, camera, juice, shop & persistence (`localStorage`)
- `js/audio.js` — Procedural Web Audio SFX & background beat
- `js/math.js` — `mat4` and math utilities
