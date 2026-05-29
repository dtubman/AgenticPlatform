// =============================================================================
// Game Configuration & Entry Point
// =============================================================================
// This file creates the Phaser.Game instance with all global settings.
// It must be loaded LAST in index.html so all scene classes are already defined.

const config = {
    type: Phaser.CANVAS,              // Canvas renderer — avoids WebGL-specific issues
    pixelArt: true,                   // Nearest-neighbor scaling for crisp pixel art
    width: 1440,
    height: 900,
    physics: {
        default: 'arcade',
        arcade: {
            gravity: { y: 500 },      // 500 px/s² downward, per DESIGN.md
            debug: true                // Physics debug ON by default; press D to toggle
        }
    },
    // Scenes run in order: Load (preload assets) → Platformer (gameplay)
    scene: [Load, Platformer]
};

const game = new Phaser.Game(config);
