# The giant (final boss)

Barnaby Glugg, fifty storeys tall, backlit. Free art: modelled and inked in code
(sources in the project files, `story/art/giant/`).

**Body coordinates**: origin at the top-left corner of `body.webp`, 1 unit = 1 image pixel, y down.
Layers start above and beside it, so their positions can be negative.
To draw a layer un-rotated, put its top-left corner at the position below.
To turn it, turn it about its pivot.

Draw in this order (back to front):

| # | File | Size | Top-left (body coords) | Pivot (body coords) | Pivot inside the file |
|---|------|------|------|------|------|
| 1 | `body.webp` | 1100 x 1000 | 0, 0 | 550, 1000 (waist) | 550, 1000 |
| 2 | `head-*.webp` | 640 x 740 | 230, -540 | 550, 100 (neck) | 320, 640 |
| 3 | `arm-palm.webp` (screen left) | 860 x 1320 | -410, -610 | 200, 295 (shoulder) | 610, 905 |
| 4 | `arm-bottle.webp` (screen right) | 800 x 1360 | 680, -520 | 900, 295 (shoulder) | 220, 815 |

Everything together covers x -410 to 1480 and y -610 to 1000 (1890 x 1610). The body is cut off flat at
y = 1000, so hide its last 40 px or so behind the river, foam or the rooftops. The arms go in front of
the body; their shoulder ends are dark on purpose and melt into the robe for turns of about 25 degrees
either way.

Heads, all the same size and anchor, so swap them freely:
`head-bliss` (smile), `head-shout`, `head-puff` (cheeks full of mouthwash), `head-realise` (eyes open).

Useful points (body coords): eyes 476,-187 and 624,-187; mouth 550,-35; medallion centre 550,573
(radius 100); open palm centre -55,-88 (radius about 150); middle of the held bottle 1055,-23;
held cork 1105,-400.

## The bottle on its own

`bottle-0.webp` to `bottle-3.webp`, 460 x 960 each, upright, centre axis x = 230, bottle bottom y = 932,
cork top y = 48. Label area: x 52 to 408, y 372 to 756.
0 = label whole, 1 = bottom corner peeled, 2 = two thirds gone, 3 = off, showing
"WARNING. FOR GARGLING ONLY. DO NOT SWALLOW".

## Backdrop

`sky-tall.webp` 1080 x 1920, `sky-wide.webp` 1920 x 1080: opaque; the lower half is the dark, calm river.
`city-front.webp`: transparent strip of rooftops, the pharmacy and its teal cross in the middle. Stand it
on the bottom edge, in front of the giant.

`foam.webp` 1500 x 300 (extra): churned mouthwash foam that hides the flat bottom of the body. Top-left at
body coords -200, 820; draw it in front of the body and arms. It can bob a few pixels.

The bottle in `arm-bottle.webp` always wears its whole label. To show the label coming off, cut to the
separate bottle.
