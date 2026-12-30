# Rage room

[![Play](https://img.shields.io/badge/Play-2EA44F)](https://safasalam.github.io/rage-room/)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![Matter.js](https://img.shields.io/badge/Matter.js-4B5562)
![HTML Canvas](https://img.shields.io/badge/HTML%20Canvas-E34F26?logo=html5&logoColor=white)

Smash plates, televisions and whatever is making you angry, in your browser.

**Play: https://safasalam.github.io/rage-room/**

![A shelf of plates, clocks and televisions, with the bill for the damage so far](docs/screenshots/room.jpg)

- **Bat and hammer:** click or tap to hit, or hold and drag to keep swinging.
- **Hands:** grab something and throw it.
- **Bomb:** plant it and wait a second and a half.
- **Spray:** pick a colour and drag to write whatever you like on the walls. Paint sticks to objects too, and shatters with them. Nothing you write leaves your browser.
- **What's making you angry?** Type it and it arrives printed on something breakable. The text never leaves your browser.
- **Rage:** quick smashes build a streak that multiplies the bill. Fill the hazard-striped bar for seven seconds of triple damage.
- **Sweep up:** clears the room and gives you a receipt.

Keyboard: `1` to `5` pick a weapon, `R` restocks, `M` mutes. With the room focused, the arrow keys aim and space hits.

## Run it locally

There is nothing to install or build. You need Python 3, or any other static file server:

```bash
npm start
```

Then open http://localhost:8080.

```bash
npm test
```

After changing anything in `src`, `css` or `vendor`, run this before committing, so returning players never get a mix of old and new files:

```bash
npm run version
```

## How it works

| File | Job |
| --- | --- |
| `src/geometry.js` | Cuts an object into Voronoi shards around the point of impact |
| `src/score.js` | Bill, streaks and rage |
| `src/label.js` | Fits typed text to an object |
| `src/objects.js` | Draws and describes every breakable thing |
| `src/room.js` | Physics world: stock, hit, shatter, explode, sweep |
| `src/render.js` | Draws the room and effects |
| `src/audio.js` | Synthesised sound |
| `src/main.js` | Input, controls and the frame loop |

Physics is [matter-js](https://brm.io/matter-js/) 0.20.0 (MIT), kept in `vendor/`. Fonts load from Google Fonts.
