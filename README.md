# Frostbite Frenzy

An original Christmas 3D platformer in the spirit of 1990s console corridor platformers, starring **Sir Flurry**, a snowman with a top hat, a carrot nose and a very long scarf. The Frost Baron has stolen the Christmas lights. Spin, roll and double-jump through three levels and a boss fight to get them back.

Everything is generated in code: geometry, textures (canvas), and music and sound effects (WebAudio). There are no external assets.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build into dist/
```

Desktop browser with WebGL 2. Keyboard and gamepad are supported.

## Controls

| Action | Keyboard | Gamepad |
| --- | --- | --- |
| Move | WASD / Arrow keys | Left stick / D-pad |
| Jump (press again in the air to double jump) | Space / Z | A |
| Spin attack | J / Shift / X | X / Y |
| Roll (hold). Press in the air for a ground pound | K / C / Ctrl | B / bumpers / RT |
| Pause | Esc / P | Start |
| Retry level / Fullscreen / Mute / FPS | R / F / M / F3 | - |

## How to play

- **Hat = health.** One hit knocks your hat off (grab it again). A hit without a hat costs a life. A candy cane shield absorbs one hit.
- **Fire melts you.** Standing in fire fills the melt meter; at 100% it counts as a hit.
- **Spin** breaks crates, stuns nutcrackers, defeats other enemies and deflects boss shards.
- **Roll** crushes crates and enemies and grows bigger when rolling over snow.
- **Ice** is slippery. **Conveyors** push you. **Pistons** crush you.
- **Ground pound:** press Roll in the air to slam down. It breaks crates, stuns enemies and hurts the boss.
- **Combos:** chain 3 or more crate/enemy hits within a couple of seconds for bonus lights.
- **Springs, crumbling platforms and hot cocoa** (cools you down and returns your hat) appear in the levels.
- **Difficulty** (Easy / Normal / Hard) is in Settings and applies to the next level.
- **Crates:** ornament (5 lights), boom (jump on it to light the fuse, or spin it to explode right away), bell (checkpoint), candy shield, and +1 life.
- **Lights:** collect 100 for an extra life. Each level also has 5 gifts and a hidden golden star.
- After the three levels are cleared, the boss portal in North Pole Plaza unlocks.

## Levels

1. **Candy Cane Canyon** - forward run: stepping stones, moving lollipop platforms, an ice slide, a narrow candy bridge and a crate alley.
2. **Chimney Chase** - a giant snowball chases you across rooftops while the camera looks back at you. Keep moving.
3. **Toy Factory Frenzy** - conveyor belts, pistons and wind-up toys, then a side-scrolling section.
4. **The Frost Baron** - three phases (shard fans, ground slam shockwaves, icicle rain). He drops to the floor when exposed: spin, roll or stomp him. 6 HP.

## Look and feel

A software-style "PS1" renderer: the scene renders at 240 lines into an offscreen target, with vertex snapping (wobble), nearest-neighbor 64x64 textures, fog, and a 15-bit-style Bayer-dithered upscale. The wobble and dither can be turned off in Settings.

## Project layout

```
src/engine   renderer, input, audio synth, textures, materials, particles
src/game     world + collision, player controller, boss, interactions, decor
src/levels   hub, candy, chimney, factory, boss level builders
src/main.ts  game loop, camera, menus, HUD, save
```

Progress, best times and settings are saved in `localStorage`. See [CHANGELOG.md](CHANGELOG.md) for the 100 improvements in v1.1.

## Design notes and decisions

- Physics is a custom axis-separated AABB solver (no slopes, step-up of about 0.3 units) running at a fixed 120 Hz.
- The camera is always oriented the same way; "follow", "side" and "chase" are camera offsets per zone. In side zones the player is locked to a lane.
- The affine texture warp of the original hardware is **not** implemented; vertex snapping, low resolution, dithering and color quantization are.
- Levels were verified with a scripted bot (all three levels and the boss fight are completable) and a headless browser smoke test with no console errors.
- Music is original, short step-sequenced loops per area.
