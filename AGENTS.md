# AGENTS.md

## Project Overview

A 2D side-scrolling platformer built with **Phaser 3.70.0** (Canvas renderer, pixel art mode). No build system, bundler, or package manager — plain HTML with `<script>` tags. Phaser is bundled locally at `lib/phaser.js`. The game loads directly in a browser via `index.html`.

**Current state**: The project has a complete `DESIGN.md` specification, all game assets (tilemaps, sprites, audio), and the Phaser library, but the source code files referenced by `index.html` do not yet exist:
- `src/main.js` — Phaser game config & boot
- `src/Scenes/Load.js` — Asset loading scene
- `src/Scenes/Platformer.js` — Main gameplay scene

These three files need to be created to implement the game described in `DESIGN.md`.

## Running the Game

Serve the project root with any static HTTP server (Phaser needs fetch for atlas/JSON loading). Example:

```bash
npx http-server . -p 8000 -c-1
# Then open http://localhost:8000
```

Opening `index.html` via `file://` will **fail** for atlas and tilemap JSON fetch requests.

## Architecture

### Scene Structure

| Scene | File | Purpose |
|---|---|---|
| Load | `src/Scenes/Load.js` | Loads all assets, creates global animations, then auto-transitions to Platformer |
| Platformer | `src/Scenes/Platformer.js` | All gameplay: player, enemies, coins, flag, physics, camera, HUD, VFX |

No title screen, no menu, no multi-level system. The game boots directly into gameplay.

### Script Load Order (in `index.html`)

1. `lib/phaser.js`
2. `src/Scenes/Load.js`
3. `src/Scenes/Platformer.js`
4. `src/main.js`

Scene classes must be defined **before** `main.js` creates the Phaser.Game config. All scripts use the global scope (no ES modules, no import/export).

### Game Flow

1. **Load scene** → loads assets + creates animations → `this.scene.start("platformerScene")`
2. **Platformer scene** → active gameplay
3. **End state** (win/death) → camera-pinned overlay, game frozen → press **R** → `this.scene.restart()`

## Key Design Decisions & Gotchas

### Physics & Collision

- **Collision is property-based, not index-based**: Tile collision is determined by the custom `collides` boolean property on each tile in the Tiled tileset (`Project3Tileset`). Not all tiles have `collides: true` — you must iterate tileset tiles and check this property when setting up collision.
- **Two tilesets on one layer**: The tile layer composites `Project3Tileset` (firstgid: 1) and `kenny_tilemap_packed` (firstgid: 50). Both must be added to the tilemap via `addTilesetImage` with their respective asset keys.
- **Player-enemy interaction is overlap, not collider**: Enemies kill the player on any contact (no stomp mechanic). Using overlap means no physical push between bodies.
- **Enemy bodies are dynamic + immovable**: They have gravity (so they walk on platforms) but `immovable = true` prevents the player from pushing them.
- **No coyote time, no jump buffering**: Jump requires `body.blocked.down === true` AND `Phaser.Input.Keyboard.JustDown(upKey)` on the same frame. This is intentionally strict.

### Player Movement

- Uses **acceleration-based physics** (not direct velocity). Player accelerates at 500 px/s², decelerates via drag at 1600 px/s². Do not set velocity directly for horizontal movement — use `setAccelerationX()`.
- Facing direction flip is **inverted from typical**: moving left = unflipped (default), moving right = flipped. This affects walking dust particle direction.

### Audio

- **Call `this.sound.stopAll()` at the start of the Platformer scene** before playing BGM. This prevents audio stacking on scene restart.
- BGM loops and is stopped on death/win/restart.

### Camera-Pinned UI

- End screen overlay and score HUD use `setScrollFactor(0)` to pin to screen space.
- End screen depth: backdrop=19, text=20. HUD depth=10.

### Debug Rendering

- Physics debug is **on by default**. Press **D** to toggle.

## Asset Reference

All assets are in `assets/`. Phaser load path is set via `this.load.setPath("./assets/")`.

### Key Asset Mappings

| Phaser Load Key | Type | Source | Purpose |
|---|---|---|---|
| `"platformer-level-1"` | Tilemap JSON | `Project3Map.tmj` | Level layout |
| `"tilemap_tiles"` | Image | `sheet.png` | Primary tileset (70×70 tiles, 7 columns, 49 tiles) |
| `"kenny_tiles"` | Image | `tilemap_packed.png` | Secondary tileset (18×18 source frames) |
| `"tilemap_sheet"` | Spritesheet | `tilemap_packed.png` (frameWidth:18, frameHeight:18) | Coin(151), EasterEgg(67), Flag(111), Enemy(145) |
| `"platformer_characters"` | Atlas | `tilemap-characters-packed.png` + `.json` | Player & enemy sprites |
| `"kenny-particles"` | Multiatlas | `kenny-particles.json` + 5 PNG pages | Particle VFX |

### Tilemap Structure

- **Map dimensions**: 150×25 tiles, 70×70 px each → 10,500×1,750 px world
- **Tile layer**: `"Tile Layer 1"` — solid ground and platforms
- **Object layer**: `"Object Layer 1"` — spawn points for coins, enemies, flag, easter egg
- Object names for spawning: `"coin"`, `"Enemy"`, `"Flag"`, `"EasterEgg"`

### Object Layer Entities (from Tiled map)

- **Coins**: 15+ objects with `name: "coin"`, gid 201
- **Enemies**: 6 objects with `name: "Enemy"`, gid 195. Positions: (3780,1190), (4200,1190), (4900,1540), (5825,977), (4830,1260), (8540,1120). No `patrolStart`/`patrolEnd` custom properties defined in the map — use defaults (spawn_x ± 200).
- **Flag**: 1 object at (9170, 1190), gid 111
- **EasterEgg**: 1 object at (3920, 1610), gid 117

### Aseprite Files

The `Smoke FX Lite` `.aseprite`/`.ase` files and their exported sprite sheet PNGs in `assets/` are **source art only** — not referenced by game code. Only `kenny-particles` multiatlas is used for runtime particles.

## Animation Definitions (created in Load scene)

| Key | Atlas | Frames | FPS | Loop |
|---|---|---|---|---|
| `"walk"` | `platformer_characters` | `tile_0000.png` → `tile_0001.png` | 15 | Yes |
| `"idle"` | `platformer_characters` | `tile_0000.png` (single) | — | Yes |
| `"jump"` | `platformer_characters` | `tile_0001.png` (single) | — | No |
| `"enemy_walk"` | `platformer_characters` | `tile_0010.png` → `tile_0011.png` | 8 | Yes |

The `enemy_walk` animation is **defined but not played** in the current design — enemies display as static sprites while patrolling.

## Important Constants (from DESIGN.md)

| Constant | Value | Notes |
|---|---|---|
| Player spawn | (500, 1099) | World coordinates |
| Player scale | 2.5× | ~18px source → ~45px on screen |
| Horizontal acceleration | 500 px/s² | Applied while direction held |
| Horizontal drag | 1600 px/s² | Deceleration when no input |
| Max velocity | 2000 px/s | Caps horizontal speed |
| Gravity | 500 px/s² | Downward, global |
| Jump velocity | −500 px/s | Instantaneous upward |
| Enemy patrol speed | 80 px/s | Fixed |
| Patrol range default | spawn_x ± 200 px | Unless Tiled properties override |
| Camera zoom | 0.75× | Zoomed out |
| Camera lerp | (0.25, 0.25) | Smooth follow with lag |
| Camera deadzone | 50×50 px | Small central zone |
| Canvas size | 1440×900 px | Fixed |
| Renderer | Phaser.CANVAS | Not WebGL |
| Pixel art | true | Prevents sub-pixel interpolation |
| Fall death threshold | y > map height + 100 px | 1750 + 100 = 1850 |

## Tiled Editor Notes

- Map file format: `.tmj` (Tiled JSON, Tiled version 1.12.1)
- Tileset definition: `Project3Tileset.tsj` (standalone, also embedded in map)
- The tileset `Project3Tileset` has 49 tiles (7 columns). Tile IDs with `collides: true`: 0-5, 7-11, 14-18, 21-25, 28-32, 35-39, 42-46. Tiles 6, 12, 13, 19, 20, 26, 27, 33, 34, 40, 41, 47, 48 do NOT have `collides` set (passable).
- The `kenny_tilemap_packed` tileset (firstgid: 50) does NOT have `collides` properties — its tiles are decorative/collectible only.

## Conventions

- No bundler, no npm — all dependencies are vendored in `lib/`
- Scene class names: PascalCase (e.g., `Load`, `Platformer`)
- Asset keys: kebab-case or snake_case strings (e.g., `"platformer-level-1"`, `"tilemap_tiles"`)
- No ES modules — all code uses global scope
- Canvas renderer (not WebGL) — avoid WebGL-specific APIs
- All source files are plain `.js` (not TypeScript)
