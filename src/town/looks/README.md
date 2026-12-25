# Art styles

Each style is a pair of files here, `<id>.js` and `<id>.css`, plus a folder of pictures in `assets/town/looks/<id>/`. The list is in `../looks.js`. `pixel` is the first one and keeps its pictures in `assets/town/`.

`<id>.js` exports `create({ atlas, trees, calm, pictures })`. `calm` is true when the player has asked for less movement. It returns the parts below. Everything is measured in art pixels (a person is about 50 tall), and `x, y` are already on the screen.

| Part | What it draws |
| --- | --- |
| `chunk(cx, cy, zoom)` | One 128 by 128 square of ground, as a canvas. Use `inSquares()` from `../land.js` to draw it from smooth outlines. Leave water clear to show `water()` |
| `water(ctx, view, time)` | The river, filling the screen, before anything else |
| `shadow` | `{ colour, alpha, lean, squash, all }` or `null`. `all` gives trees and lamps a shadow too |
| `lift` | Optional: `{ sprite: [blend mode, colour, alpha] }`, to tint a sprite that came out too dark |
| `behind` | Optional: the same three, for a leafy tree with another in front of it |
| `glow` | `{ stops, lamps, windows }` or `null`: light added round lamps and doors |
| `tones` | Map colours, as `[r, g, b]` for each kind of ground |
| `doses` | Colours of the pips over a zombie that needs several doses: given, still needed |
| `foot(ctx, x, y, r)` | The shadow under someone |
| `ring(ctx, x, y, r, type, time)` | The ring under what the button would use. `type` is `cure` for a zombie |
| `pin(ctx, x, y, open)` | The marker over a door. `y` is its top, and it is about 11 tall |
| `post(ctx, x, y)` | A signpost standing at `x, y` |
| `dose(ctx, x, y, time)` | A thrown dose. Teal, always |
| `spark(ctx, x, y, colour, left)` | One bit of a burst, with `left` seconds to go |
| `weather(ctx, view, time)` | Optional: petals, fireflies, paper grain, anything over the top |

`sheet.json` holds `{ res, pad, things }`: how many picture pixels to an art pixel, the spare room round each sprite, and where each one is. A sprite it leaves out is drawn from the pixel sheet, so a new door still shows up.
