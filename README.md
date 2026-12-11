# Snake

The classic phone game, rebuilt for the browser on an HTML canvas with no libraries and no build step.

**Play it:** https://lakshsre.github.io/snake/

- A pale green pixel screen (96 × 60 pixels, scaled up without smoothing) and a keypad with 2, 4, 6 and 8 to steer and 5 to start or pause, like the old phones.
- Nine speed levels, with walls on or off (off lets the snake come out the other side).
- Every fifth meal brings a critter for a short time; the quicker you catch it, the more it is worth.
- Turns are buffered, so two quick presses between steps both count, and a turn that would reverse the snake into itself is ignored.
- Arrow keys, WASD or the number keys; on a phone, the keypad or a swipe on the screen. The game pauses when you leave the tab. Your best score is kept in your browser.

## Files
- `js/core.js`: the rules (moving, turning, growing, walls, critters, scoring), with no drawing code.
- `js/game.js`: the pixel screen, its 3 × 5 font, the keypad and input.
- `tests/core.test.js`: tests for the rules. Run them with `node --test tests/core.test.js`.

Add `?embed=1` to the address to hide the page title, which is how the game appears inside my portfolio.
