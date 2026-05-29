// =============================================================================
// Enemy Class
// =============================================================================
// A patrolling enemy that walks back and forth between two x-coordinates.
// Uses a dynamic body (gravity affects it) but is immovable (the player
// cannot push it). Contact with the player via overlap kills the player —
// there is NO stomp mechanic.
//
// The enemy_walk animation is defined (in the Load scene) but NOT played
// per the current design — enemies display as static sprites while patrolling.

class Enemy extends Phaser.Physics.Arcade.Sprite {
    static PATROL_SPEED = 80;            // px/s fixed patrol speed
    static DEFAULT_PATROL_RANGE = 200;  // px default distance from spawn each direction

    constructor(scene, x, y, patrolStart, patrolEnd) {
        super(scene, x, y, "tilemap_sheet", 145);

        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.setScale(2.5);        // Same scale as the player
        this.setOrigin(0.5, 1);    // Center-bottom anchor for ground alignment
        this.setDepth(1);

        // Dynamic body (gravity) but immovable — physics resolves it against
        // the tilemap, but the player cannot push it via overlap/collider
        this.body.setImmovable(true);

        // Patrol bounds: use Tiled custom properties if provided,
        // otherwise default to spawn position ± 200 px
        this.patrolStart = patrolStart ?? (x - Enemy.DEFAULT_PATROL_RANGE);
        this.patrolEnd = patrolEnd ?? (x + Enemy.DEFAULT_PATROL_RANGE);

        // Start patrolling immediately — walk right by default
        this.body.setVelocityX(Enemy.PATROL_SPEED);
        this.setFlipX(false);     // Face right (unflipped) per DESIGN.md
    }

    // ---------------------------------------------------------------------------
    // patrol — Call once per frame to update the enemy's walking direction
    // When the enemy reaches a patrol bound, its velocity reverses.
    // Between bounds, the current velocity persists (no change needed).
    // ---------------------------------------------------------------------------
    patrol() {
        if (this.x <= this.patrolStart) {
            // Hit left bound → walk right
            this.body.setVelocityX(Enemy.PATROL_SPEED);
            this.setFlipX(false);    // Face right (unflipped) per DESIGN.md
        } else if (this.x >= this.patrolEnd) {
            // Hit right bound → walk left
            this.body.setVelocityX(-Enemy.PATROL_SPEED);
            this.setFlipX(true);     // Face left (flipped) per DESIGN.md
        }
        // Otherwise: continue current direction (velocity already set)
    }
}
