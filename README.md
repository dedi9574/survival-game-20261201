# Wildroot — Survive the Long Night

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/dedi9574/survival-game-20261201/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/dedi9574/survival-game-20261201/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Wildroot** is a top-down survival game in a forest clearing, played in a desktop
browser from plain static files. You are a forager with an axe and an empty belly:
gather wood, stone and berries by day, build a campfire before dark, and when night
falls the wolves come — your fire keeps them back, your axe keeps them off. Eat
berries to stay fed. Survive as many days as you can.

## The game

- **A living day:** a 150-second cycle — day, dusk, night, dawn — with a sun and moon
  clock, stars and fireflies at night, and a darkness that closes in around your
  light.
- **Gather and craft:** chop trees for wood, pick berry bushes, mine rocks for stone.
  A campfire (5 wood + 3 stone) lights the night and heals you near it; a spike trap
  (4 wood) snaps shut on anything that steps on it.
- **Hunger and health:** hunger drains all the time and faster than you think — eat
  berries (key `1` or click the berry slot). Starving drains health; daylight and
  campfire warmth restore it.
- **The threat:** wolves spawn at the forest's edge each night and hunt you. They fear
  campfire light and circle it, but away from the fire they close in and bite. Your
  axe swing drives them off.
- **Feel:** a camera that follows you through a world bigger than the screen, hit
  feedback, floating pickups, and a HUD in the same hand-drawn art as the world.

## Controls

- **WASD / arrows** — move
- **E** — gather / chop / mine what is near
- **Space** — swing the axe
- **B** — build a campfire (5 wood + 3 stone)
- **T** — set a spike trap (4 wood)
- **1** — eat a berry (or click the berry slot)
- **P / Esc** — pause · **Click** — start, and eat from the inventory

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

The staged scenes are deterministic: `?shot=day|night|start|end&seed=7`
(see `shots.json`). After a scene's first frame is drawn,
`window.__shotReady` is set to `true`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=prianto-prianto&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
