# Pharmageddon

A cheeky zombie outbreak game set in Brisbane. You're a hero pharmacist, and you cure the zombies instead of killing them. Every cure becomes a paying customer.

Two modes are playable: Last Counter Standing (siege defence) and Take Two and Fling (a physics launcher). The siege street, the boss, the interns and the bin chickens are placeholder art.

## Play it

Run `npm start`, then open <http://localhost:8000>. There is nothing to install or build, but it needs Python 3 for the local server.

**Last Counter Standing** is the front page.

- Tap or click zombies to dose them before they reach the counter.
- Tap cured customers once to sell them something extra.
- Cure zombies to charge the pestle, then press Slam (or the space bar).
- Press P or Escape to pause.

**Take Two and Fling** is at <http://localhost:8000/fling.html>.

- Drag back anywhere and let go to fling a tablet. Tap while it flies to make it fizz early.
- Foam does the curing. A tablet that lands in the river fizzes too, and tips the boats.
- On a keyboard, the arrow keys aim, space flings and fizzes, and R starts the boat again.

## Install it

Open the game in a browser and it can be installed like an app, with its own icon and full screen. It then plays without internet.

- **Android, Windows, Mac (Chrome or Edge):** press Install the game on the title screen.
- **iPhone and iPad:** tap Share, then Add to Home Screen.

This needs a secure (https) address, or `localhost` on your own computer.

After adding or changing game files, run `npm run offline` to update the list that installed copies save. A new mode's page also needs the manifest, icon and font links from `index.html`, and `offerInstall()` from `src/shared/install.js`.

## Where things are

| Path | What it holds |
| --- | --- |
| `src/shared/zombies.js` | The zombie roster and how dosing works, for every mode |
| `src/shared/economy.js` | Sale prices, streaks and the saved business, for every mode |
| `src/shared/sprites.js` | Character drawing: paintings from `assets/characters`, with drawn stand-ins |
| `src/shared/sound.js`, `assets/audio` | Effects and music. The music files are not in the repository yet, because their credits need adding first |
| `src/shared/world.js`, `data/world.json` | Names and jokes, still a draft |
| `src/shared/modes.js` | The page each mode lives on, and the links between them |
| `src/shared/install.js`, `sw.js`, `manifest.webmanifest` | Installing the game and playing it offline |
| `src/modes/siege/config.js` | Shifts, upgrades and every number worth tuning |
| `src/modes/siege/sim.js` | Siege rules, with no drawing |
| `src/modes/siege/view.js`, `main.js` | Drawing, screens and input |
| `src/modes/fling/config.js` | Boats, medicines and every number worth tuning |
| `src/modes/fling/sim.js` | Fling rules: floating, fizzing, foam and curing, with no drawing |
| `src/modes/fling/view.js`, `main.js`, `progress.js` | Drawing, screens and input, and which boats are cleared |
| `src/vendor` | The [Planck](https://github.com/piqnt/planck.js) physics engine, unchanged (MIT licence alongside) |

`npm test` checks the rules. `npm run balance` plays hundreds of games with simulated players and prints how far each kind gets. `npm run balance:fling` does the same for each boat in Take Two and Fling; add a number of games and a boat's id to check just one, such as `npm run balance:fling 60 smoko`.
