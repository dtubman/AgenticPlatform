// =============================================================================
// ParticleManager — Manages all particle effects in the game
// =============================================================================
// Creates two types of emitters:
//   1. Walking dust — continuous emitters (one per direction) that follow the
//      player while grounded and moving. Two emitters are needed because the
//      dust must blow BEHIND the player (opposite to facing), and Phaser
//      particle emitter speedX can't be changed dynamically after creation.
//   2. Star emitter — burst-only emitter for jump stars (8 particles) and
//      death burst (16 particles). Created with emitting:false so it only
//      fires on demand via explode().

class ParticleManager {
    constructor(scene) {
        this.scene = scene;
        this.createDustEmitters();
        this.createStarEmitter();
    }

    // ---------------------------------------------------------------------------
    // Two walking-dust emitters, one per blow direction.
    // Only the emitter whose direction matches "behind the player" is active.
    // ---------------------------------------------------------------------------
    createDustEmitters() {
        // Shared config for both dust emitters
        const dustConfig = {
            frames: ["smoke_03.png", "smoke_09.png"],
            lifespan: 350,
            scale: { start: 0.03, end: 0.1 },
            alpha: { start: 1, end: 0.1 },
            speedY: { min: -10, max: 10 },
            emitting: false,     // Start stopped — we control start/stop manually
            quantity: 1,
            frequency: 50        // Emit one particle every 50 ms while active
        };

        // Dust blowing to the RIGHT (used when player faces left / unflipped)
        this.dustRight = this.scene.add.particles(0, 0, "kenny-particles", {
            ...dustConfig,
            speedX: 100
        });
        this.dustRight.setDepth(1);

        // Dust blowing to the LEFT (used when player faces right / flipped)
        this.dustLeft = this.scene.add.particles(0, 0, "kenny-particles", {
            ...dustConfig,
            speedX: -100
        });
        this.dustLeft.setDepth(1);
    }

    // ---------------------------------------------------------------------------
    // Star emitter — burst-only (emitting:false), triggered via explode()
    // ---------------------------------------------------------------------------
    createStarEmitter() {
        this.starEmitter = this.scene.add.particles(0, 0, "kenny-particles", {
            frames: ["star_04.png", "star_05.png"],
            scale: { start: 0.06, end: 0 },
            alpha: { start: 1, end: 0 },
            lifespan: 400,
            speedX: { min: -80, max: 80 },
            speedY: { min: -100, max: -20 },
            emitting: false        // Never auto-emits; only fires on explode()
        });
        this.starEmitter.setDepth(2);
    }

    // ---------------------------------------------------------------------------
    // emitJumpStars — Burst of 8 star particles at the player's feet
    // ---------------------------------------------------------------------------
    emitJumpStars(player) {
        // Player origin is (0.5, 1), so player.y = feet position
        this.starEmitter.explode(8, player.x, player.y);
    }

    // ---------------------------------------------------------------------------
    // emitDeathBurst — Burst of 16 star particles at the player's center
    // ---------------------------------------------------------------------------
    emitDeathBurst(player) {
        // Center of the player (accounting for origin at bottom)
        const centerY = player.y - player.displayHeight / 2;
        this.starEmitter.explode(16, player.x, centerY);
    }

    // ---------------------------------------------------------------------------
    // updateWalkDust — Call every frame to start/stop/position walking dust
    // Dust appears when the player is grounded AND moving, and blows behind them.
    // ---------------------------------------------------------------------------
    updateWalkDust(player) {
        if (!player.isAlive) {
            this.dustRight.emitting = false;
            this.dustLeft.emitting = false;
            return;
        }

        const grounded = player.body.blocked.down;
        const moving = Math.abs(player.body.velocity.x) > 10;

        if (grounded && moving) {
            // Select the correct emitter based on facing direction
            // flipX=true → facing right → dust blows left (use dustLeft)
            // flipX=false → facing left → dust blows right (use dustRight)
            const facingRight = player.flipX;
            const activeDust = facingRight ? this.dustLeft : this.dustRight;
            const inactiveDust = facingRight ? this.dustRight : this.dustLeft;

            inactiveDust.emitting = false;
            activeDust.emitting = true;

            // Position the emitter behind the player (offset from center)
            const offsetMag = player.displayWidth / 2 - 10;
            const offsetX = facingRight ? -offsetMag : offsetMag;
            const offsetY = -5;    // Slightly above the feet (origin is at bottom)
            activeDust.setPosition(player.x + offsetX, player.y + offsetY);
        } else {
            this.dustRight.emitting = false;
            this.dustLeft.emitting = false;
        }
    }

    // ---------------------------------------------------------------------------
    // stopWalkDust — Immediately stops all walking dust (called on death)
    // ---------------------------------------------------------------------------
    stopWalkDust() {
        this.dustRight.emitting = false;
        this.dustLeft.emitting = false;
    }
}
