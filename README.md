# Pharmageddon

A cheeky zombie outbreak game set in Brisbane. You're a hero pharmacist, and you cure the zombies instead of killing them. Every cure becomes a paying customer.

Four modes are playable: Last Counter Standing (siege defence), Take Two and Fling (a physics launcher), Pop Goes the Blister (a swipe game) and Herbs & Spite (garden defence). The siege street, the boss, the interns and most of the bin chickens are placeholder art.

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

**Pop Goes the Blister** is at <http://localhost:8000/swipe.html>.

- Swipe over a flying pack to pop its blisters. Along the middle gets both rows. The tablets go the way you swiped.
- Tablets cure the zombies they land on. Missed ones stay good on the ground for five seconds.
- Finish a pack for a bonus and a strong capsule. Finish it in one swipe for a bigger bonus and two capsules.
- Don't touch the cane toads. Do shoo the bin chickens.
- After 22 cures he throws a golden capsule. Pop it to dose everyone.

**Herbs & Spite** is at <http://localhost:8000/garden.html>.

- Tap a herb, then a spot in the garden, or drag it there. Each herb costs spite, which trickles in by itself.
- Zombies come down five rows. Herbs work faster beside different neighbours: gold dots show how many a spot has.
- A trampled herb gives back half its price in spite.
- Rampant Mint plants itself. Tap the extras to weed them for spite.
- Tap cones and bin chickens to get rid of them, and cured customers to sell them something extra.
- After 25 cures, tap the golden capsule to dose everyone.
- On a keyboard, 1 to 8 pick a herb, the arrow keys and Enter place it, 0 pulls one out and G uses the capsule.

**Pecking Order** is at <http://localhost:8000/battle.html>. The town opens it with `?rival=<id>&from=town`.

- Read the rival pet's body language, then pick the attitude that beats it. Brash beats cute, cute beats sly, sly beats brash.
- The game keeps notes on what each bit of body language meant last time. Some pets bluff, and two change their habits mid-battle.
- Tap when the gold ring meets the white one to hit harder, or to brace. Timed taps can be turned off from the pause screen.
- Repeating an attitude weakens it. Full grit unlocks the pet's signature move.
- Beat a rival to hire their pet. The last rival opens once the other five are beaten.
- On a keyboard, 1 to 4 pick a move and space times the tap.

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
| `src/shared/sound.js`, `assets/audio` | Effects and music, with credits in `assets/audio/CREDITS.md` |
| `src/shared/world.js`, `data/world.json` | Names and jokes, still a draft |
| `src/shared/modes.js` | The page each mode lives on, and the links between them |
| `src/shared/install.js`, `sw.js`, `manifest.webmanifest` | Installing the game and playing it offline |
| `src/modes/siege/config.js` | Shifts, upgrades and every number worth tuning |
| `src/modes/siege/sim.js` | Siege rules, with no drawing |
| `src/modes/siege/view.js`, `main.js` | Drawing, screens and input |
| `src/modes/swipe/config.js` | Sessions, free samples and every number worth tuning |
| `src/modes/swipe/sim.js` | Swipe rules, with no drawing |
| `src/modes/swipe/player.js` | A pretend player, for the title screen and the balance tool |
| `src/modes/swipe/view.js`, `main.js` | Drawing, screens and input. The look is `siege.css` plus `swipe.css` |
| `assets/swipe`, `assets/audio/CREDITS-swipe.md` | Its paintings, and the credits for its music |
| `src/modes/fling/config.js` | Boats, medicines and every number worth tuning |
| `src/modes/fling/sim.js` | Fling rules: floating, fizzing, foam and curing, with no drawing |
| `src/modes/fling/view.js`, `main.js`, `progress.js` | Drawing, screens and input, and which boats are cleared |
| `src/modes/garden/config.js` | Herbs, nights, the shed and every number worth tuning |
| `src/modes/garden/sim.js` | Garden rules, with no drawing |
| `src/modes/garden/view.js`, `main.js`, `progress.js` | Drawing, screens and input, and which nights are done |
| `src/shared/roster.js` | The pet interns, their training, and which rivals are beaten |
| `src/shared/progress.js` | How far the player has come, and which of the hero's looks to draw |
| `src/modes/battle` | Pecking Order: numbers in `config.js`, rules in `sim.js`, stage in `view.js`, screens in `main.js` |
| `assets/garden` | Its woodblock paintings |
| `src/vendor` | The [Planck](https://github.com/piqnt/planck.js) physics engine, unchanged (MIT licence alongside) |

`npm test` checks the rules. `npm run balance` plays hundreds of games with simulated players and prints how far each kind gets, and `npm run balance:swipe` does it for Pop Goes the Blister. `npm run balance:garden` plays every night of Herbs & Spite; add a night's number to check just one. `npm run balance:fling` does the same for each boat in Take Two and Fling; add a number of games and a boat's id to check just one, such as `npm run balance:fling 60 smoko`.
