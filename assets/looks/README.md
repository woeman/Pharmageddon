# What the mirror draws with

Everything the character creator needs that isn't code. The code is in `src/shared/look`.

| Files | What they are |
| --- | --- |
| `p/<coat>-coat.webp` | The three white coats: 1 classic, 2 collar up, 3 sweeping |
| `p/<coat>-<piece>.webp` | One piece of clothing, fitted to that coat (see below) |
| `pieces.json` | Where each piece goes: left, top, width, height, and how many layers |
| `m/<outfit>.webp` | For a painted outfit. Red: the old head, to rub out. Green: skin, to recolour |
| `m/<outfit>-behind.webp` | The flames that were behind his head |
| `body-two-*`, `body-wide-*` | The town's walking body, in trousers and in wide legs. `place` says which bit of cloth each dot shows, `part` says which garment and how bright |
| `rig-1` to `rig-4` | Where his head is in every step, for the painted walking sheets |
| `heads.webp`, `heads.json` | Hair, hats, glasses and beards for the walking sheets, from eight directions |
| `sets.webp` | Buttons for the ready-made outfits: twenty across, two down, in the order of `sets.js` |

A piece is several pictures stacked top to bottom, each the size given in `pieces.json`:

1. Red is what it covers. Green is how bright its main cloth is there. Blue is the same for its second colour.
2. Its own ink, which never changes colour.
3. If there is a third: how far the print shifts to follow the folds (red across, green down, 128 is none), and blue is how bright bare skin is.

The pictures must be lossless, because they are numbers.

## Adding things

- **A hairstyle, hat or pair of glasses:** draw it in `head.js`, name it in `options.js`, and add it to the walking heads.
- **A print:** one entry in `patterns.js`. Give it a price in `PRINT_COST` if it's special. Nothing else is needed.
- **A colour:** add it to its list in `options.js`.
- **A ready-made outfit:** one line in `sets.js`, then paint `sets.webp` again and change its shape in `mirror.js` and `collection.css`.
- **A piece of clothing:** a picture for each coat, its size in `pieces.json`, its name in `options.js`, and how it looks on the walking body in `walker.js`.
- **A town style:** give it a brush in `STYLES` in `walker.js`. Until then his mirror clothes are painted in pixels there.

`tests/look.test.js` fails if a piece has no picture.
