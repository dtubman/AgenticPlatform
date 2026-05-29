# Game Design Document — Platformer

## Overview

A 2D side-scrolling platformer. The player controls a small cube-shaped character who runs, jumps, and collects coins across a horizontally-scrolling level filled with platforms, patrolling enemies, a hidden collectible, and a finish flag. The game ends when the player reaches the flag (win) or falls off the map / touches an enemy (death). There is one level with no progression system — the player may restart at any time.

---

## Player Avatar

### Movement

The player moves left/right using **acceleration-based physics**, not direct velocity. This produces inertia: the character takes a few frames to reach full speed and a few frames to slow down.

| Property | Value | Notes |
|---|---|---|
| Horizontal acceleration | 500 px/s² | Applied while left/right is held |
| Horizontal drag | 1600 px/s² | Deceleration when no directional input |
| Max velocity | 2000 px/s | Caps horizontal speed |
| Gravity | 500 px/s² downward | Applied globally to all physics bodies |
| Jump velocity | −500 px/s (upward) | Instantaneous velocity set on jump |
| World collision | Yes | Player collides with world bounds |

The player **cannot** change direction or brake instantly — drag handles deceleration naturally. This is intentional and gives the movement a weighty, physical feel.

### Facing Direction

- Moving left: sprite faces right (default / unflipped).
- Moving right: sprite is horizontally flipped (mirrored).
- The flip direction affects the walking dust particle emission direction (dust blows behind the player).

### Jump

- Only possible when the player is on the ground (`body.blocked.down === true`).
- The jump check requires the up key to be pressed on the exact frame (`JustDown`), not held.
- There is **no coyote time** (grace period after leaving a ledge) and **no jump buffering** (grace period before landing). The player must be grounded and press jump in the same frame.

### Spawn Position

The player spawns at world coordinates **(500, 1099)** — left-center of the map, near the bottom of the level.

### Sprite & Animation

- **Texture atlas**: `"platformer_characters"`
- **Default frame**: `"tile_0000.png"`
- **Scale**: 2.5× (makes the ~18px source sprite ~45px on screen)

| Animation | Frames | Frame rate | Loop |
|---|---|---|---|
| Idle | `"tile_0000.png"` (single frame) | — | Yes |
| Walk | `"tile_0000.png"` → `"tile_0001.png"` | 15 fps | Yes |
| Jump | `"tile_0001.png"` (single frame) | — | No |

Animation selection:
- Grounded + moving → walk
- Grounded + no input → idle
- Airborne → jump (overrides walk/idle)

---

## Level & World

### Tilemap

- **Source file**: `assets/Project3Map.tmj` (Tiled JSON export, Tiled version 1.12.1)
- **Map key** (Phaser load): `"platformer-level-1"`
- **Dimensions**: 150 tiles wide × 25 tiles tall
- **Tile size**: 70 × 70 px
- **Total world size**: 10,500 × 1,750 px
- **Orientation**: Orthogonal
- **Render order**: Right-down

### Tile Layer

- **Layer name**: `"Tile Layer 1"`
- **Type**: Tile layer (collision tiles)
- Composites **two tilesets** on the same layer:

| Tileset name (in Tiled) | Asset key (Phaser) | Source image | Grid | Tile count |
|---|---|---|---|---|
| `Project3Tileset` | `"tilemap_tiles"` | `sheet.png` | 7 columns, 70×70 px | 49 |
| `kenny_tilemap_packed` | `"kenny_tiles"` | `tilemap_packed.png` | 18×18 source frames, scaled up | (full sheet) |

### Collision

Collision is **not** determined by tile index. Each tile in the Tiled tileset has a custom boolean property **`collides`**. Tiles where `collides = true` produce solid collision boundaries; tiles without this property (or where it is false) are passable.

In the `Project3Tileset`, the majority of tiles have `collides: true` set. This is the primary collision tileset for ground and platforms.

### Object Layer

- **Layer name**: `"Object Layer 1"`
- **Type**: Object group
- Objects are placed as point/rectangle markers with specific names to spawn game entities at their x,y position.

### World Bounds

Physics world bounds are set to the full tilemap dimensions (10,500 × 1,750 px). The player collides with world bounds. Falling below the map (y > map height + 100 px) triggers death.

---

## Game Objects

All game objects are spawned from the Tiled object layer. Objects are identified by their **`name`** field.

### Coins

| Property | Value |
|---|---|
| Object name | `"coin"` |
| Texture | Spritesheet `"tilemap_sheet"`, frame index **151** |
| Physics | Static group (immovable, no gravity) |
| Origin | Center-bottom (0.5, 1) |
| Scale | 1.5× |
| Collision with player | **Overlap** (no physical push) |
| Effect on contact | Destroyed. Score +100. Play coin SFX. |

Coins are the primary collectible. They do not animate or rotate. They are solid visual sprites placed in the level at positions determined by the level designer.

### Easter Egg (Secret Collectible)

| Property | Value |
|---|---|
| Object name | `"EasterEgg"` |
| Texture | Spritesheet `"tilemap_sheet"`, frame index **67** |
| Physics | Static group (immovable, no gravity) |
| Origin | Center-bottom (0.5, 1) |
| Scale | 2× |
| Collision with player | **Overlap** |
| Effect on contact | Destroyed. Sets "easter egg found" flag. Plays coin SFX. Shows floating text "✨ Secret found!" that rises 40 px over 1.5 seconds while fading out, then is destroyed. No score. |

There is exactly one easter egg in the level. Finding it changes the win message text to include "✨ You found the secret!" before "YOU WIN!", but does not affect score.

### Flag (Win Condition)

| Property | Value |
|---|---|
| Object name | `"Flag"` |
| Texture | Spritesheet `"tilemap_sheet"`, frame index **111** |
| Physics | Static group (immovable, no gravity) |
| Origin | Center-bottom (0.5, 1) |
| Scale | 3× |
| Collision with player | **Overlap** |
| Effect on contact | Triggers win state (see Win/Loss section). |

There is exactly one flag, placed at the end of the level.

### Enemies

| Property | Value |
|---|---|
| Object name | `"Enemy"` |
| Texture | Spritesheet `"tilemap_sheet"`, frame index **145** |
| Physics | Dynamic group (affected by gravity), **immovable = true** (player cannot push them) |
| Origin | Center-bottom (0.5, 1) |
| Scale | 2.5× (same as player) |
| Collision with ground | **Collider** (enemies walk on platforms) |
| Collision with player | **Overlap** (no physical push between player and enemy) |

#### Enemy Patrol AI

Enemies walk back and forth horizontally between two x-coordinates:

| Parameter | Default | Source |
|---|---|---|
| `patrolStart` | enemy spawn x − 200 px | Tiled custom property `patrolStart`, or default |
| `patrolEnd` | enemy spawn x + 200 px | Tiled custom property `patrolEnd`, or default |
| Patrol speed | 80 px/s | Fixed (not configurable per enemy in current design) |

Behavior per frame:
- If enemy x ≤ patrolStart → set velocity to +80 px/s, face right (unflipped).
- If enemy x ≥ patrolEnd → set velocity to −80 px/s, face left (flipped).
- Otherwise → continue current velocity and direction.

Enemies have the `enemy_walk` animation defined (frames `"tile_0010.png"` → `"tile_0011.png"` at 8 fps from the `"platformer_characters"` atlas), but it is **not currently played** during gameplay. The enemies display as static sprites while patrolling.

#### Enemy–Player Interaction

When the player overlaps an enemy, the player **always dies**. There is no stomp mechanic — touching an enemy from any direction (including from above) kills the player. This is because overlap (not collider) is used, so there is no physical interaction between the two bodies.

---

## Win & Loss Conditions

### Win

Triggered when the player overlaps the flag while alive.

Effects:
1. `isAlive` set to false (prevents double-trigger).
2. BGM stops. Win SFX plays.
3. Player frozen: velocity set to (0,0), acceleration zeroed, gravity disabled.
4. End screen overlay displayed (see End Screen section).

### Death — Enemy Contact

Triggered when the player overlaps an enemy while alive.

Effects:
1. `isAlive` set to false (prevents double-trigger).
2. Hit SFX plays.
3. Player tinted red (color `0xff4444`).
4. Player launched upward with velocity (0, −200).
5. Death particle burst (16 star particles at player position).
6. Walking VFX stopped.
7. BGM stops.
8. After 900 ms: end screen displayed.

### Death — Fall

Triggered when the player's y position exceeds the map height + 100 px (i.e., fallen off the bottom of the level).

Effects: Same as enemy-contact death sequence (calls the same `playerDie` function).

### End Screen

Displayed on both win and death. This is a camera-pinned overlay:

| Element | Position | Style | Notes |
|---|---|---|---|
| Semi-transparent backdrop | Center of camera viewport, full camera size | Black rectangle, 70% opacity, depth 19 | Darkens the game world behind the text |
| Result message | Center of camera viewport | 48px, colored (white for win, red `#ff4444` for death), black stroke 6px, centered alignment, depth 20 | Win text includes "YOU WIN!\nScore: N". Death text is "YOU DIED\nScore: N". If easter egg was found, "✨ You found the secret!\n" is prepended to win text. |
| Restart prompt | Center + 100px below result | 28px, gray `#aaaaaa`, black stroke 4px, depth 20 | Reads "Press R to play again" |

All elements use `setScrollFactor(0)` so they are positioned in screen space (pinned to the camera), not world space.

While the end screen is visible, the player's max velocity is set to 0 and gravity is disabled as a secondary freeze mechanism. Pressing **R** restores max velocity to 2000 and restarts the scene.

---

## Scoring

| Event | Points |
|---|---|
| Collect a coin | +100 |

Score is displayed as a HUD text at screen position (16, 16) — top-left corner, pinned to the camera. The display format is `"Score: N"`. Score text style: 18px white text with black stroke (4px), depth 10.

There is no high score, no score persistence, and no score penalties.

---

## Controls

| Input | Action |
|---|---|
| Left arrow key | Move left (accelerate left) |
| Right arrow key | Move right (accelerate right) |
| Up arrow key | Jump (only when grounded, press-not-hold) |
| R | Restart scene (works during gameplay and on end screen) |
| D | Toggle physics debug rendering (hitboxes, velocity vectors) |

Debug rendering is **on by default** when the game loads.

---

## Camera

| Property | Value |
|---|---|
| Bounds | Full map (0, 0, 10500, 1750) |
| Follow target | Player sprite |
| Lerp | (0.25, 0.25) — smooth follow with lag |
| Deadzone | 50 × 50 px — small central zone where the camera doesn't adjust |
| Zoom | 0.75× (zoomed out, showing 75% more of the world than default) |

The camera follows the player smoothly with lerp, meaning it trails slightly behind the player's movement. The deadzone means small movements within a 50×50 px center region don't cause camera adjustments.

---

## Visual Effects

### Walking Dust

- **Type**: Continuous particle emitter (manually started/stopped)
- **Texture**: Multiatlas `"kenny-particles"`, frames `"smoke_03.png"` and `"smoke_09.png"`
- **Behavior**: Emits while the player is grounded and moving. Stops when the player stops or is airborne.
- **Particle properties**: Scale 0.03→0.1, lifespan 350ms, alpha 1→0.1
- **Position**: Follows the player sprite at offset (displayWidth/2 − 10, displayHeight/2 − 5)
- **Direction**: Horizontal speed matches `PARTICLE_VELOCITY` (100 px/s) in the direction opposite to the player's facing. Dust blows behind the walking player.

### Jump Stars

- **Type**: Single-burst particle emitter (`explode`)
- **Texture**: Multiatlas `"kenny-particles"`, frames `"star_04.png"` and `"star_05.png"`
- **Behavior**: Fires 8 particles in a single burst at the moment of jump. Not continuous.
- **Particle properties**: Scale 0.06→0, alpha 1→0, lifespan 400ms, speedX −80 to +80, speedY −100 to −20, emitting: false (burst only)
- **Position**: At the player's feet (player.y + displayHeight/2)

### Death Burst

- Same emitter as jump stars, but fires 16 particles instead of 8.
- Position: At the player's center (player.x, player.y).

### Easter Egg Text

- Floating text "✨ Secret found!" at 14px, gold fill `#ffe066`, black stroke 3px.
- Starts at (player.x, player.y − 60), origin center.
- Tweens upward 40px while fading to 0 alpha over 1.5 seconds, then self-destructs.

---

## Audio

All audio files are in `assets/`.

| Key | Source file | Type | Volume | Notes |
|---|---|---|---|---|
| `bgm` | `mondamusic-retro-arcade-game-music-512837.mp3` | Music | 0.4 | Loops. Stopped on death/win/restart. |
| `jump` | `jump.wav` | SFX | 0.6 | Played on jump |
| `land` | `tap.wav` | SFX | 0.5 | Played on landing (transition from airborne to grounded) |
| `coin` | `coin.wav` | SFX | 0.7 | Played on coin collection and easter egg collection |
| `hit` | `hurt.wav` | SFX | 0.8 | Played on enemy contact |
| `win` | `power_up.wav` | SFX | 0.8 | Played on flag reach |

On scene start, all currently playing sounds are stopped (`sound.stopAll()`) before re-adding and playing the BGM. This prevents audio stacking on scene restart.

---

## Asset Catalog

### Sprites & Atlases

| Load key | Type | Source file(s) | Frame spec | Purpose |
|---|---|---|---|---|
| `"platformer_characters"` | Atlas | `tilemap-characters-packed.png` + `tilemap-characters-packed.json` | Named frames: `tile_XXXX.png` (zero-padded 4) | Player character & enemy sprites |
| `"tilemap_tiles"` | Image | `sheet.png` | 70×70 px tiles, 7 columns | Primary tileset (Project3Tileset) |
| `"kenny_tiles"` | Image | `tilemap_packed.png` | 18×18 px source frames | Secondary tileset (Kenny packed tilemap) |
| `"tilemap_sheet"` | Spritesheet | `tilemap_packed.png` | frameWidth: 18, frameHeight: 18 | Used for coin (frame 151), easter egg (frame 67), flag (frame 111), enemy (frame 145) |
| `"kenny-particles"` | Multiatlas | `kenny-particles.json` + `kenny-particles-0.png` through `kenny-particles-4.png` | Named frames: `smoke_03.png`, `smoke_09.png`, `star_04.png`, `star_05.png` | Particle effects |

### Tilemap

| Load key | Source file | Format |
|---|---|---|
| `"platformer-level-1"` | `Project3Map.tmj` | Tiled JSON (`.tmj`) |

### Tileset Definition Files

| File | Purpose |
|---|---|
| `Project3Tileset.tsj` | Tiled tileset definition for the primary tileset (embedded in map but also saved separately) |

### Aseprite Source Files

The `Smoke FX Lite` `.aseprite` / `.ase` files in the assets directory are **source art** for the particle sprites — they are not directly loaded by the game. The exported sprite sheet PNGs (`SmokeFX Lite SpriteSheet *.png`) are also present but not referenced by the game code. Only the `kenny-particles` multiatlas is used for runtime particles.

### Audio Files

All audio is loaded from `assets/` with `setPath("./assets/")` active.

| Loaded key | File |
|---|---|
| `"jump"` | `jump.wav` |
| `"coin"` | `coin.wav` |
| `"hit"` | `hurt.wav` |
| `"win"` | `power_up.wav` |
| `"land"` | `tap.wav` |
| `"bgm"` | `mondamusic-retro-arcade-game-music-512837.mp3` |

---

## Animation Definitions

All animations are created in the Load scene, before gameplay begins. They are globally available to any scene.

| Key | Atlas | Frames | Frame rate | Loop | Purpose |
|---|---|---|---|---|---|
| `"walk"` | `platformer_characters` | `tile_0000.png` → `tile_0001.png` | 15 fps | Yes | Player walking |
| `"idle"` | `platformer_characters` | `tile_0000.png` (single) | — | Yes | Player standing |
| `"jump"` | `platformer_characters` | `tile_0001.png` (single) | — | No | Player airborne |
| `"enemy_walk"` | `platformer_characters` | `tile_0010.png` → `tile_0011.png` | 8 fps | Yes | Enemy patrolling (defined but not currently played) |

---

## Rendering

- **Renderer**: Canvas (Phaser.CANVAS), not WebGL.
- **Pixel art mode**: `pixelArt: true` — prevents sub-pixel interpolation when sprites are scaled, keeping pixel art crisp.
- **Canvas size**: 1440 × 900 px.

---

## Game Flow

1. **Load scene**: Displays nothing (no loading bar). Loads all assets and creates global animations. Automatically transitions to the Platformer scene.
2. **Platformer scene**: Active gameplay. Player moves, collects coins, avoids enemies, reaches flag or dies.
3. **End state**: Win or death overlay pinned to camera. Game is frozen. Press R to restart the Platformer scene from the beginning (all state reset, same level).

There is no title screen, no menu, no level select, and no multiple levels. The game boots directly into gameplay.
