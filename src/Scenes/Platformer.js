// =============================================================================
// Platformer Scene — Main gameplay
// =============================================================================
// This is where all gameplay happens: the player moves, collects coins,
// avoids enemies, and reaches the flag (or dies trying).
//
// To keep create() and update() short, the setup and per-frame logic are
// split into named helper methods. Each method handles one concern:
//   create:  createMap, createPlayer, createGameObjects, setupPhysics,
//            setupCamera, setupInput, setupAudio, setupEvents
//   update:  updatePlayer, updateEnemies, updateParticles,
//            checkFallDeath, handleRestart, handleDebugToggle

class Platformer extends Phaser.Scene {
    constructor() {
        super("platformerScene");
    }

    // =========================================================================
    // CREATE — Runs once when the scene starts (or restarts via R key)
    // =========================================================================
    create() {
        this.createMap();
        this.createPlayer();
        this.createGameObjects();
        this.setupPhysics();
        this.setupCamera();
        this.setupInput();

        // Systems that manage particles, HUD, and the end screen
        this.particles = new ParticleManager(this);
        this.hud = new HUD(this);
        this.endScreen = new EndScreen(this);

        this.setupAudio();
        this.setupEvents();
    }

    // -------------------------------------------------------------------------
    // createMap — Load the Tiled tilemap and set up collision
    // -------------------------------------------------------------------------
    createMap() {
        this.map = this.add.tilemap("platformer-level-1");

        // Each Tiled tileset name maps to a Phaser asset key
        const tileset1 = this.map.addTilesetImage("Project3Tileset", "tilemap_tiles");
        const tileset2 = this.map.addTilesetImage("kenny_tilemap_packed", "kenny_tiles");

        // The tile layer composites BOTH tilesets
        this.groundLayer = this.map.createLayer("Tile Layer 1", [tileset1, tileset2]);

        // Collision is determined by the custom "collides" property on each tile
        // in the Tiled tileset, NOT by tile index. Any tile with collides=true
        // becomes a solid surface.
        this.groundLayer.setCollisionByProperty({ collides: true });

        // Physics world bounds match the map horizontally; extended vertically
        // to allow the player to fall below the map before the death check triggers
        this.physics.world.setBounds(
            0, -500,
            this.map.widthInPixels,
            this.map.heightInPixels + 1000
        );
    }

    // -------------------------------------------------------------------------
    // createPlayer — Instantiate the player at the spawn position
    // -------------------------------------------------------------------------
    createPlayer() {
        this.player = new Player(this, Player.SPAWN_X, Player.SPAWN_Y);
    }

    // -------------------------------------------------------------------------
    // createGameObjects — Read the Tiled object layer and spawn game entities
    // Objects are identified by their "name" field in the Tiled editor.
    // -------------------------------------------------------------------------
    createGameObjects() {
        const spawnPoints = this.map.getObjectLayer("Object Layer 1").objects;

        // Initialize physics groups for each object type
        this.coins = this.physics.add.staticGroup();       // Immovable, no gravity
        this.enemies = this.physics.add.group();            // Dynamic (gravity applies)
        this.flags = this.physics.add.staticGroup();
        this.easterEggs = this.physics.add.staticGroup();

        // Single pass through all objects in the layer
        // Tiled tile objects (gid) store x at the LEFT edge and y at the BOTTOM edge.
        // Since we set origin to (0.5, 1), the sprite's center-bottom is at (x, y).
        // Y is correct (bottom = bottom), but X needs adjustment: add width/2 to
        // shift from left-edge to center. This matches Phaser's createFromObjects.
        for (const point of spawnPoints) {
            const adjustedX = point.x + (point.width || 0) / 2;

            switch (point.name) {
                // --- Coins ---
                case "coin": {
                    const coin = this.coins.create(adjustedX, point.y, "tilemap_sheet", 151);
                    coin.setOrigin(0.5, 1);
                    coin.setScale(1.5);
                    break;
                }
                // --- Enemies ---
                case "Enemy": {
                    // Tiled custom properties are optional — use ?. to handle undefined
                    const props = point.properties;
                    const patrolStart = props?.find(p => p.name === "patrolStart")?.value;
                    const patrolEnd = props?.find(p => p.name === "patrolEnd")?.value;
                    const enemy = new Enemy(this, adjustedX, point.y, patrolStart, patrolEnd);
                    this.enemies.add(enemy);
                    break;
                }
                // --- Flag (win condition) ---
                case "Flag": {
                    const flag = this.flags.create(adjustedX, point.y, "tilemap_sheet", 111);
                    flag.setOrigin(0.5, 1);
                    flag.setScale(3);
                    break;
                }
                // --- Easter Egg (secret collectible) ---
                case "EasterEgg": {
                    const egg = this.easterEggs.create(adjustedX, point.y, "tilemap_sheet", 67);
                    egg.setOrigin(0.5, 1);
                    egg.setScale(2);
                    break;
                }
            }
        }

        // After changing scale/origin on static group members, recalculate
        // their physics bodies so hitboxes align with the visible sprites
        this.coins.refresh();
        this.flags.refresh();
        this.easterEggs.refresh();
    }

    // -------------------------------------------------------------------------
    // setupPhysics — Colliders (physical interaction) and overlaps (detection)
    // -------------------------------------------------------------------------
    setupPhysics() {
        // Player and enemies walk on the ground
        this.physics.add.collider(this.player, this.groundLayer);
        this.physics.add.collider(this.enemies, this.groundLayer);

        // Overlaps: no physical push between bodies, just event detection
        // Player-enemy overlap → player dies (no stomp mechanic)
        this.physics.add.overlap(this.player, this.enemies, this.hitEnemy, null, this);
        // Player-coin overlap → collect the coin
        this.physics.add.overlap(this.player, this.coins, this.collectCoin, null, this);
        // Player-flag overlap → win
        this.physics.add.overlap(this.player, this.flags, this.reachFlag, null, this);
        // Player-easterEgg overlap → secret found
        this.physics.add.overlap(this.player, this.easterEggs, this.collectEasterEgg, null, this);
    }

    // -------------------------------------------------------------------------
    // setupCamera — Follow the player with lerp, deadzone, and zoom
    // -------------------------------------------------------------------------
    setupCamera() {
        const cam = this.cameras.main;
        cam.setBounds(0, 0, this.map.widthInPixels, this.map.heightInPixels);
        cam.startFollow(this.player, true, 0.25, 0.25);   // lerp (0.25, 0.25)
        cam.setDeadzone(50, 50);                           // Small central zone
        cam.setZoom(0.75);                                 // Zoomed out to show more
    }

    // -------------------------------------------------------------------------
    // setupInput — Arrow keys for movement, R for restart, D for debug
    // -------------------------------------------------------------------------
    setupInput() {
        this.cursors = this.input.keyboard.createCursorKeys();
        this.keyR = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R);
        this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    }

    // -------------------------------------------------------------------------
    // setupAudio — Stop all sounds first (prevents stacking on restart),
    // then play the background music on loop.
    // -------------------------------------------------------------------------
    setupAudio() {
        this.sound.stopAll();
        this.sound.play("bgm", { volume: 0.4, loop: true });
    }

    // -------------------------------------------------------------------------
    // setupEvents — Listen for player events to trigger VFX / end screens
    // The Player class emits these; the scene handles the response.
    // -------------------------------------------------------------------------
    setupEvents() {
        this.events.on("playerJumped", (player) => {
            this.particles.emitJumpStars(player);
        });

        this.events.on("playerDied", (player) => {
            this.particles.emitDeathBurst(player);
            this.particles.stopWalkDust();
            this.sound.stopAll();

            // Show death screen after a short delay (death animation plays first)
            this.time.delayedCall(900, () => {
                // Secondary freeze: max velocity 0, no gravity (per DESIGN.md)
                player.body.setMaxVelocity(0, 0);
                player.body.setAllowGravity(false);
                player.body.setVelocity(0, 0);
                this.endScreen.show(false, this.hud.getScore());
            });
        });

        this.events.on("playerWon", (player) => {
            this.particles.stopWalkDust();
            this.sound.stopAll();
            this.sound.play("win", { volume: 0.8 });
            this.endScreen.show(true, this.hud.getScore());
        });
    }

    // =========================================================================
    // OVERLAP CALLBACKS
    // =========================================================================

    // Collect a coin — destroy it, play SFX, add score
    collectCoin(player, coin) {
        coin.destroy();
        this.sound.play("coin", { volume: 0.7 });
        this.hud.addScore(100);
    }

    // Hit an enemy — any contact kills the player (no stomp mechanic)
    hitEnemy(player, enemy) {
        player.die();
    }

    // Reach the flag — trigger win
    reachFlag(player, flag) {
        player.win();
    }

    // Collect the easter egg — destroy it, play SFX, show floating text
    collectEasterEgg(player, egg) {
        egg.destroy();
        this.sound.play("coin", { volume: 0.7 });
        this.endScreen.setEasterEggFound();

        // Floating text that rises and fades out over 1.5 seconds
        const text = this.add.text(player.x, player.y - 60, "✨ Secret found!", {
            fontSize: "14px",
            color: "#ffe066",
            stroke: "#000000",
            strokeThickness: 3
        });
        text.setOrigin(0.5);
        text.setDepth(15);

        this.tweens.add({
            targets: text,
            y: text.y - 40,
            alpha: 0,
            duration: 1500,
            onComplete: () => text.destroy()
        });
    }

    // =========================================================================
    // UPDATE — Runs every frame
    // =========================================================================
    update() {
        this.updatePlayer();
        this.updateEnemies();
        this.updateParticles();
        this.checkFallDeath();
        this.handleRestart();
        this.handleDebugToggle();
    }

    // Process player input and animation each frame
    updatePlayer() {
        this.player.handleInput(this.cursors);
        this.player.updateAnimation();
    }

    // Run patrol AI on every enemy in the group
    updateEnemies() {
        this.enemies.getChildren().forEach(enemy => enemy.patrol());
    }

    // Update walking dust position and direction to follow the player
    updateParticles() {
        this.particles.updateWalkDust(this.player);
    }

    // Kill the player if they fall below the map
    checkFallDeath() {
        if (this.player.y > this.map.heightInPixels + 100) {
            this.player.die();
        }
    }

    // Press R at any time to restart the scene (all state is reset)
    handleRestart() {
        if (Phaser.Input.Keyboard.JustDown(this.keyR)) {
            this.scene.restart();
        }
    }

    // Press D to toggle physics debug rendering (hitboxes, velocity vectors)
    handleDebugToggle() {
        if (Phaser.Input.Keyboard.JustDown(this.keyD)) {
            const debug = this.physics.world.debugGraphic;
            debug.visible = !debug.visible;
            if (!debug.visible) {
                debug.clear();   // Wipe existing debug drawings when hiding
            }
        }
    }
}
