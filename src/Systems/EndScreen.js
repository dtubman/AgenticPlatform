// =============================================================================
// EndScreen Class — Win/death overlay pinned to the camera
// =============================================================================
// Creates three camera-pinned elements (backdrop, result text, restart prompt)
// that are initially hidden. When show() is called, they become visible and
// display the appropriate message based on whether the player won or died.
//
// All elements use setScrollFactor(0) so they stay in screen space.
// Depth ordering: backdrop=19, text=20 (above everything else).
//
// Note: The camera is zoomed to 0.75×. ScrollFactor(0) elements are still
// affected by camera zoom, so the end screen may appear slightly smaller than
// the full canvas. A potential improvement would be to compensate for zoom
// by scaling elements by 1/zoom, or to use a second un-zoomed camera for UI.

class EndScreen {
    constructor(scene) {
        this.scene = scene;
        this.visible = false;
        this.foundEasterEgg = false;

        const W = scene.scale.width;    // 1440
        const H = scene.scale.height;   // 900

        // Semi-transparent backdrop covering the full camera view
        this.backdrop = scene.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.7);
        this.backdrop.setScrollFactor(0);
        this.backdrop.setDepth(19);
        this.backdrop.setVisible(false);

        // Result message — centered on screen
        this.resultText = scene.add.text(W / 2, H / 2, "", {
            fontSize: "48px",
            color: "#ffffff",
            stroke: "#000000",
            strokeThickness: 6,
            align: "center"
        });
        this.resultText.setOrigin(0.5);
        this.resultText.setScrollFactor(0);
        this.resultText.setDepth(20);
        this.resultText.setVisible(false);

        // Restart prompt — 100 px below the result message
        this.restartText = scene.add.text(W / 2, H / 2 + 100, "Press R to play again", {
            fontSize: "28px",
            color: "#aaaaaa",
            stroke: "#000000",
            strokeThickness: 4
        });
        this.restartText.setOrigin(0.5);
        this.restartText.setScrollFactor(0);
        this.restartText.setDepth(20);
        this.restartText.setVisible(false);
    }

    // Mark that the easter egg was found (affects win message text)
    setEasterEggFound() {
        this.foundEasterEgg = true;
    }

    // Display the end screen with the appropriate message
    show(won, score) {
        this.visible = true;

        if (won) {
            let winMessage = "YOU WIN!\nScore: " + score;
            // Prepend secret-found message if the easter egg was collected
            if (this.foundEasterEgg) {
                winMessage = "✨ You found the secret!\n" + winMessage;
            }
            this.resultText.setText(winMessage);
            this.resultText.setColor("#ffffff");   // White for win
        } else {
            this.resultText.setText("YOU DIED\nScore: " + score);
            this.resultText.setColor("#ff4444");    // Red for death
        }

        this.backdrop.setVisible(true);
        this.resultText.setVisible(true);
        this.restartText.setVisible(true);
    }

    // Check whether the end screen is currently showing
    isVisible() {
        return this.visible;
    }
}
