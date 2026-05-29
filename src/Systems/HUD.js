// =============================================================================
// HUD Class — Manages the score display
// =============================================================================
// The score text is pinned to the top-left corner of the screen using
// setScrollFactor(0), so it stays visible as the camera scrolls.
// Depth 10 keeps it above the tile layer (0) but below the end screen (19-20).

class HUD {
    constructor(scene) {
        this.score = 0;

        // Create the score text at screen position (16, 16) — top-left corner
        this.scoreText = scene.add.text(16, 16, "Score: 0", {
            fontSize: "18px",
            color: "#ffffff",
            stroke: "#000000",
            strokeThickness: 4
        });
        this.scoreText.setScrollFactor(0);   // Pinned to screen, doesn't scroll
        this.scoreText.setDepth(10);          // Above tiles, below end screen
    }

    // Add points to the score and update the display
    addScore(points) {
        this.score += points;
        this.scoreText.setText("Score: " + this.score);
    }

    // Return the current score (used by the end screen)
    getScore() {
        return this.score;
    }
}
