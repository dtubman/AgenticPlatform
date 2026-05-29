// =============================================================================
// Load Scene — Preloads all assets and creates global animations
// =============================================================================
// This scene runs first. It displays no loading bar (per DESIGN.md — the
// assets are small enough that loading is instant). Once all assets are in
// memory and animations are defined, it automatically transitions to the
// Platformer scene.
//
// Animations created here are GLOBAL — they're available to any scene.
// This is the recommended pattern: define animations once in the load scene,
// play them anywhere.

class Load extends Phaser.Scene {
    constructor() {
        super("loadScene");
    }

    preload() {
        // Base path — all asset filenames are relative to ./assets/
        this.load.setPath("./assets/");

        // ---- Tilemap ----
        this.load.tilemapTiledJSON("platformer-level-1", "Project3Map.tmj");

        // ---- Tileset images (for the tilemap renderer) ----
        this.load.image("tilemap_tiles", "sheet.png");                  // Primary tileset (70×70 px tiles)
        this.load.image("kenny_tiles", "tilemap_packed.png");           // Secondary tileset (18×18 source frames)

        // ---- Spritesheet for game objects (coins, enemies, flag, easter egg) ----
        // Same source image as kenny_tiles, but loaded as a spritesheet so we
        // can reference individual frames by index (e.g., frame 151 = coin)
        this.load.spritesheet("tilemap_sheet", "tilemap_packed.png", {
            frameWidth: 18,
            frameHeight: 18
        });

        // ---- Character atlas (player & enemy sprites with named frames) ----
        this.load.atlas(
            "platformer_characters",
            "tilemap-characters-packed.png",
            "tilemap-characters-packed.json"
        );

        // ---- Particle effects atlas ----
        this.load.multiatlas("kenny-particles", "kenny-particles.json");

        // ---- Audio ----
        this.load.audio("jump", "jump.wav");
        this.load.audio("coin", "coin.wav");
        this.load.audio("hit", "hurt.wav");
        this.load.audio("win", "power_up.wav");
        this.load.audio("land", "tap.wav");
        this.load.audio("bgm", "mondamusic-retro-arcade-game-music-512837.mp3");
    }

    create() {
        // =====================================================================
        // Global Animation Definitions
        // =====================================================================
        // Frame names in the atlas follow the pattern tile_XXXX.png
        // (zero-padded to 4 digits). generateFrameNames builds the list.

        // Player walk — 2-frame loop at 15 fps
        this.anims.create({
            key: "walk",
            frames: this.anims.generateFrameNames("platformer_characters", {
                prefix: "tile_",
                start: 0,
                end: 1,
                zeroPad: 4,
                suffix: ".png"
            }),
            frameRate: 15,
            repeat: -1
        });

        // Player idle — single frame, looping (stays on that frame)
        this.anims.create({
            key: "idle",
            frames: this.anims.generateFrameNames("platformer_characters", {
                prefix: "tile_",
                start: 0,
                end: 0,
                zeroPad: 4,
                suffix: ".png"
            }),
            repeat: -1
        });

        // Player jump — single frame, does NOT loop
        this.anims.create({
            key: "jump",
            frames: this.anims.generateFrameNames("platformer_characters", {
                prefix: "tile_",
                start: 1,
                end: 1,
                zeroPad: 4,
                suffix: ".png"
            }),
            repeat: 0
        });

        // Enemy walk — 2-frame loop at 8 fps
        // DEFINED but NOT PLAYED per the current design. Enemies display as
        // static sprites while patrolling. Swap idle→enemy_walk if desired.
        this.anims.create({
            key: "enemy_walk",
            frames: this.anims.generateFrameNames("platformer_characters", {
                prefix: "tile_",
                start: 10,
                end: 11,
                zeroPad: 4,
                suffix: ".png"
            }),
            frameRate: 8,
            repeat: -1
        });

        // ---- Transition to gameplay ----
        this.scene.start("platformerScene");
    }
}
