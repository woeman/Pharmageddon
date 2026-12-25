# Pharmageddon

A cheeky zombie outbreak game set in Brisbane. You're a hero pharmacist, and you cure the zombies instead of killing them. Every cure becomes a paying customer.

Two modes are playable:

- **Last Counter Standing** (`index.html`), siege defence. The street, the boss, the interns and the bin chickens are placeholder art.
- **Pop Goes the Blister** (`swipe.html`), a swipe game at South Bank. The boss and the interns are placeholder art.

## Play it

Run `npm start`, then open <http://localhost:8000>. There is nothing to install or build, but it needs Python 3 for the local server.

**Last Counter Standing**

- Tap or click zombies to dose them before they reach the counter.
- Tap cured customers once to sell them something extra.
- Cure zombies to charge the pestle, then press Slam (or the space bar).
- Press P or Escape to pause.

**Pop Goes the Blister** is at <http://localhost:8000/swipe.html>.

- Swipe over a flying pack to pop its blisters. Along the middle gets both rows. The tablets go the way you swiped.
- Tablets cure the zombies they land on. Missed ones stay good on the ground for five seconds.
- Finish a pack for a bonus and a strong capsule. Finish it in one swipe for a bigger bonus and two capsules.
- Don't touch the cane toads. Do shoo the bin chickens.
- After 22 cures he throws a golden capsule. Pop it to dose everyone.

## Where things are

| Path | What it holds |
| --- | --- |
| `src/shared/zombies.js` | The zombie roster and how dosing works, for every mode |
| `src/shared/economy.js` | Sale prices, streaks and the saved business, for every mode |
| `src/shared/sprites.js` | Character drawing: paintings from `assets/characters`, with drawn stand-ins |
| `src/shared/sound.js`, `assets/audio` | Effects and music. The music files are not in the repository yet, because their credits need adding first |
| `src/shared/world.js`, `data/world.json` | Names and jokes, still a draft |
| `src/modes/siege/config.js` | Shifts, upgrades and every number worth tuning |
| `src/modes/siege/sim.js` | Siege rules, with no drawing |
| `src/modes/siege/view.js`, `main.js` | Drawing, screens and input |
| `src/modes/swipe/config.js` | Sessions, free samples and every number worth tuning |
| `src/modes/swipe/sim.js` | Swipe rules, with no drawing |
| `src/modes/swipe/player.js` | A pretend player, for the title screen and the balance tool |
| `src/modes/swipe/view.js`, `main.js` | Drawing, screens and input. The look is `siege.css` plus `swipe.css` |
| `assets/swipe`, `assets/audio/CREDITS-swipe.md` | Its paintings, and the credits for its music |

`npm test` checks the rules. `npm run balance` (siege) and `npm run balance:swipe` play hundreds of games with simulated players and print how far each kind gets.
