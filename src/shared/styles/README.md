# Styles over the whole game

A style here redraws the town and every game at once. Nothing in a game changes: its canvas is copied to the graphics chip each frame and drawn again, its pictures are repainted once as they appear, and CSS restyles its buttons and panels. The list is `STYLES` in `../style.js`. Players pick one from the town, a title screen or a pause screen, and it is kept as `pharmageddon.style`.

- `engine.js` runs a style's shaders. `wear.js` puts it over a page. `pictures.js` repaints the pictures in `assets/`, whether they are an `<img>`, an inline background or in a stylesheet.
- Every style is drawn from the town's Paper Cut-Outs look, as it has the cleanest shapes.

## A style file

It exports `{ id, name, ground, css, textures, passes, fps? }`.

- `passes`: fragment shaders, `{ name, scale, frag }`. The last one goes to the screen. A pass can read any earlier one by its name.
- Supplied to each: `uFrame` (the game's own picture), `uSmooth` (the same with grain and leaves flattened), `uFlow` (xy: direction along edges, z: how sure of it, w: how strong the edge is), `uRes`, `uSize`, `uPx` (screen pixels in a CSS pixel; size every mark with it), `uTime` (0 when the player wants calm), `uScroll` (how far the game has scrolled in CSS pixels, so that marks can travel with the picture; a game sets it as `canvas.camera`), `uPic` (1 for a still picture, 0 for the game: use it to leave out page borders and vignettes), and `luma hsv rgb hash noise fbm teal`.
- `textures`: functions that return a tiling canvas, painted once.
- `ground`: the colour laid behind see-through pictures while they are painted. It sets how pale things stand out.
- `css`: scoped to `html[data-restyle="<id>"]`. `data-game` on `<html>` is the page's name (`index` for the town).
- `shared-css.js` turns a handful of colours into the CSS for the story's scenes, the last boss and the mirror. Each style calls it with its own `PAINTS`.
- `fps`: only for a look that wants stop-motion.

## Rules

- Teal means medicine and nothing else. Zombies must look unwell next to people. The hero's white coat and black hair must stand out.
- Text needs 4.5 to 1 against what is behind it.
- Stay under about 150 texture reads a pixel, as phones have to run this. A slow device is given fewer pixels.
- Nothing may flicker: no random numbers that change every frame.

A new page, panel or button needs a look in each file's `css`. A canvas needs its id in `wear.js`. After adding a style, put a 480 by 300 picture of the town in `assets/town/looks/<id>.webp` and run `npm run offline`.
