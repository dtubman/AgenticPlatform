// =============================================================================
// Player Class
// =============================================================================
// Extends Phaser.Physics.Arcade.Sprite so the player is both a display object
// and a physics body. Handles acceleration-based movement, jumping, animation
// selection, and death/win state transitions.
//
// Key design decisions from DESIGN.md:
//   - Movement uses ACCELERATION, not direct velocity — creates weighty feel
//   - Facing left = unflipped, facing right = flipped (non-standard but intentional)
//   - Jump requires grounded + JustDown (no coyote time, no jump buffering)
//   - Origin at (0.5, 1) so sprite.y = feet position

class Player extends Phaser.Physics.Arcade.Sprite {
    // ----- Physics constants (from DESIGN.md) -----
    static ACCELERATION = 500;     // px/s² horizontal push while direction is held
    static DRAG = 1600;           // px/s² deceleration when no directional input
    static MAX_SPEED = 2000;      // px/s cap on horizontal velocity
    static JUMP_VEL = -500;       // px/s instantaneous upward velocity on jump
    static SPAWN_X = 500;
    static SPAWN_Y = 1099;

    constructor(scene, x, y) {
        super(scene, x, y, "platformer_characters", "tile_0000.png");

        // Register with the scene's display list and physics world
        scene.add.existing(this);
        scene.physics.add.existing(this);

        // Visual setup
        this.setScale(2.5);        // ~18 px source → ~45 px on screen
        this.setOrigin(0.5, 1);    // Center-bottom anchor; y = feet position
        this.setDepth(1);          // Render above the tile layer (depth 0)

        // Physics setup
        this.setCollideWorldBounds(true);
        this.body.setMaxVelocity(Player.MAX_SPEED, Player.MAX_SPEED);
        this.body.setDragX(Player.DRAG);

        // ----- State flags -----
        this.isAlive = true;
        this.wasAirborne = false;  // Tracked to detect the instant of landing for SFX
    }

    // ---------------------------------------------------------------------------
    // handleInput — Reads arrow keys and applies acceleration / jump
    // Called once per frame from the Platformer scene's update loop.
    // ---------------------------------------------------------------------------
    handleInput(cursors) {
        if (!this.isAlive) return;

        // Horizontal: acceleration-based, not velocity-based
        // This gives the character inertia — takes a few frames to reach full speed
        if (cursors.left.isDown) {
            this.body.setAccelerationX(-Player.ACCELERATION);
            this.setFlipX(false);      // Left = default (unflipped) per DESIGN.md
        } else if (cursors.right.isDown) {
            this.body.setAccelerationX(Player.ACCELERATION);
            this.setFlipX(true);       // Right = horizontally flipped
        } else {
            this.body.setAccelerationX(0);
            // Drag (1600 px/s²) decelerates the player when no key is held
        }

        // Jump: ONLY when grounded AND up key was JUST pressed this frame
        // JustDown means "pressed on this exact frame" — holding does nothing
        if (Phaser.Input.Keyboard.JustDown(cursors.up) && this.body.blocked.down) {
            this.body.setVelocityY(Player.JUMP_VEL);
            this.scene.sound.play("jump", { volume: 0.6 });
            // Notify the scene so particle effects can fire
            this.scene.events.emit("playerJumped", this);
        }
    }

    // ---------------------------------------------------------------------------
    // updateAnimation — Selects the correct sprite animation each frame
    // Priority: airborne → walking → idle
    // Also detects landing (airborne→grounded) for the landing SFX.
    // ---------------------------------------------------------------------------
    updateAnimation() {
        if (!this.isAlive) return;

        const grounded = this.body.blocked.down;
        const moving = Math.abs(this.body.velocity.x) > 10;

        // Landing SFX: triggered the frame the player transitions from air to ground
        if (grounded && this.wasAirborne) {
            this.scene.sound.play("land", { volume: 0.5 });
        }
        this.wasAirborne = !grounded;

        // Animation selection (airborne overrides all)
        if (!grounded) {
            this.play("jump", true);
        } else if (moving) {
            this.play("walk", true);
        } else {
            this.play("idle", true);
        }
    }

    // ---------------------------------------------------------------------------
    // die — Triggers the death sequence from enemy contact or falling
    // Sets isAlive to false (prevents double-trigger), tints red, launches
    // the player upward, and emits a scene event for particle/SFX handling.
    // ---------------------------------------------------------------------------
    die() {
        if (!this.isAlive) return;
        this.isAlive = false;

        this.scene.sound.play("hit", { volume: 0.8 });
        this.setTint(0xff4444);                         // Red tint
        this.body.setVelocity(0, -200);                  // Launch upward
        this.body.setAccelerationX(0);                    // Stop horizontal push

        this.scene.events.emit("playerDied", this);
    }

    // ---------------------------------------------------------------------------
    // win — Triggers the win state when the player reaches the flag
    // Freezes the player completely (velocity, acceleration, gravity all zeroed)
    // ---------------------------------------------------------------------------
    win() {
        if (!this.isAlive) return;
        this.isAlive = false;

        this.body.setVelocity(0, 0);
        this.body.setAccelerationX(0);
        this.body.setMaxVelocity(0, 0);  // Secondary freeze mechanism
        this.body.setAllowGravity(false);

        this.scene.events.emit("playerWon", this);
    }
}
