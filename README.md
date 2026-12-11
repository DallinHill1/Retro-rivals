# Retro Rivals

Two-player pass-and-play arcade football for one phone. Play offense until a score, punt, or turnover, then hand the device to the other player.

## Controls

- Tap the field or **Snap Ball** to snap.
- Drag backward to aim a pass; release to throw. Aim where the receiver will be when the ball arrives.
- While aiming, right-click or tap with a second finger to switch between high and bullet passes.
- Tap the blue circle under the running back to hand off. Drag forward from the quarterback to scramble.
- Swipe up/down to dodge, forward to dive, or backward to slow down.
- Keyboard: W/S or up/down arrows dodge; A or right arrow dives; D or left arrow slows down; B switches pass type; Space snaps/hands off; Escape pauses.
- Kicks use two taps: power, then accuracy. Stop the marker in the green.

A match saves between plays, at possession changes, before conversions, and at period breaks. Both players receive a possession in each overtime round.

## Development

This is a static app with no build step or runtime dependencies. Run `npm start`, then open `http://localhost:4173`. Run `npm test` for match, input, passing, save/restore, and screen-transition checks. Run `npm run check` for JavaScript syntax checks.

The local pixel typeface is original and can be rebuilt with `python3 scripts/build-pixel-font.py` using fontTools. All sprites and stadium artwork are drawn in `stadium.js`.
