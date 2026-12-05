# Changelog

## v2.8 - Unlock all and clay button

- Settings: UNLOCK ALL opens the boss portal and every scarf.
- CLAY button on the play screen (and the C key) toggles Claymation mode.

## v2.7 - Breathers

- Each auto-checkpoint is now a rest point: it restores your hat and warms you up.

## v2.6 - Claymation mode

- Settings: CLAYMATION MODE. Lumpy clay shapes, fingerprint smudges, tilt-shift focus, 12 fps stop-motion. An in-engine imitation of a clay render, not pre-rendered Blender assets.

## v2.5 - Default graphics High

- Default graphics raised to High (phones stay on Medium). Existing desktop saves below High are bumped to High once.

## v2.4 - Meaningful collectibles

- Every 25 lights triggers a LIGHT SURGE (3.5 s speed boost).
- Gifts restore a lost hat, or give +5 lights if you still have it.

## v2.3 - Cozy pass

- Warm golden lighting, plum shadows, warm mist, lifted soft blacks, warm vignette and paper grain.
- Felt/knit weave in all textures, matte (less shiny) materials, slight hand-made wobble in props.
- Slower, larger snowflakes. Music-box melodies with sleigh bells, softer snow footsteps.
- Plaza hearth with crackling fire and stockings that light up as you clear levels.
- Optional STOP-MOTION setting (12 fps animation). Default graphics are now Medium.

## v2.2 - Pacing and variety

- Signature mechanic per level: candy sticky syrup, chimney wind gusts, factory steam vents.
- Enemies that play differently: plush pounce, yeti charge (stunned after), jack-in-the-box pop-up.
- Big 5-light sparkles, boost pads, Gifts/Crates HUD line, scarf unlocks, plaza portal stars and best times.

## v2.1 - Release polish

- Guided tutorial in the plaza: move, jump, double jump, spin, roll and ground pound, each step waits for the player to do it. Skippable (T or the Skip button), replayable from the pause menu.
- First-meeting tips for every enemy type, hazard, crate type, spring, crumbling ice, the boulder, gifts and the golden star. Each shows once and is remembered.
- Objective marker: a floating label and edge arrow to the next portal or the finish gate, with distance. Can be switched off in Settings.
- Pause screen lists the goal, time, deaths, lights, crates, gifts and the golden star, plus how the boss opens.
- Death messages say why you died (fell, melted, crushed, caught, spikes, piston).
- Automatic checkpoints every quarter of a level on solid ground. After repeated deaths (3 on Easy, 6 otherwise) you get a free shield on respawn.
- Level-complete screen shows a 3-star rating and hints about missed gifts, the golden star and crates.
- Loading screen while the game starts, and friendly error screens if startup fails or the graphics driver drops the game.

## v2.0 - Sprite polish

- Sir Flurry: wind-packed snow lumps and pressed seams, carrot ridges, scarf knot with striped, fringed tails, lashes, freckles, boot soles, hat buckle, felt fuzz and extra holly.
- New animation: blinking, idle breathing, a lean and bounce while running, swinging arms, arms up in the air, a gentle hat sway.
- Particles: sparkle-shaped bursts and six-arm snowflakes for the falling snow, replacing plain dots.

## v1.9 - iOS-style UI, square corners

1. Every corner in the app is square (global rule), including buttons, chips, bars, switches and touch controls.
2. Menus are iOS-style sheets: status bar with live clock, signal and battery, nav bar, large title.
3. Back button in the nav bar (also tappable) on every submenu.
4. Grouped list rows with hairline separators and 44px minimum tap height (48px on touch).
5. iOS switches for on/off settings.
6. Slider with a thumb and a percent readout for volume.
7. Value rows with a chevron (graphics, visual style, difficulty).
8. Small caption text under rows (graphics tier description).
9. Blue highlight for the keyboard-selected row, scrolls into view.
10. Primary blue button for Start and Resume.
11. Red text for destructive actions (reset, quit).
12. Info rows (name left, value right) for stats, credits and controls.
13. Title screen app-icon tile.
14. Sentence-case labels and titles instead of all caps.
15. Frosted translucent sheet, dark material colours, soft shadow.
16. Sheet slide-up entrance animation (off with reduced-motion).
17. Sheet scrolls on small screens and keeps its scroll position when a setting changes.
18. Keycap-style key hints in the footer; "Tap an option" on touch.
19. System font stack (SF on Apple devices) for all UI.
20. HUD chips with colour coding: gold lights and stars, red lives.
21. Empty HUD chips and the empty side card hide themselves.
22. Side card for time and bars, with thinner flat bars.
23. Messages show as a notification banner with a blue accent.
24. Hint bar is a compact chip that hides when empty.
25. FPS counter chip.
26. Touch buttons are flat frosted squares with a blue pressed state, stick base is square.
27. Compact layout for landscape phones (smaller title, tighter rows, nav title shown).
28. Safe-area padding for HUD, banner, hint and FPS chip.
29. Controls screen mentions touch controls on touch devices.
30. Scrollbars hidden inside sheets.

## v1.8 - More toy enemies

- Five more original toy-style enemies: rocking horse (rocks as it patrols), toy dragon with stitched wings, patchwork sock monkey, wind-up toy train with a spinning key, and a plush reindeer with felt antlers and a bell collar.
- Placed through the candy and factory levels.

## v1.7 - Enemy overhaul

- Enemies now snap to the surface they stand on, so none sink into or hover above floors and roofs.
- New walk animation for every enemy: step bounce, waddle, lean when chasing, squash and stretch, alternating legs, rolling wheels. Previously only the body moved and the detail pieces stayed behind.
- Three new enemies built from hundreds of faceted parts: a striped plush cat (stitched seams, button eyes), a spring-loaded jack-in-the-box clown, and a horned snow beast (stunned by stomps like the nutcracker).
- Placed in the candy and chimney levels.

## v1.6 - Object detail

- Every platform gets per-material trim (snow blobs and shingles, ice crystals and cracks, candy stripes and gumdrops, wood seams and nails, metal rivets and hazard stripes, brick caps, gingerbread icing), merged into a single draw call each.
- Crates get brackets, bolts and per-type emblems; springs get real coils and studs; the finish gate gets striped posts, bunting and bulbs; the boulder gets ice spikes and rocks; hazards get logs, embers, base plates and warning stripes.
- Detail scales with the graphics tier and is skipped on Potato.

## v1.5 - Mobile mode

- Touch controls on phones and tablets: floating left-thumb stick, JUMP / SPIN / ROLL buttons, pause button, multi-touch.
- iPhone layout: safe areas, no pinch/double-tap zoom or scroll bounce, rotate-to-landscape prompt, Add to Home Screen full-screen meta tags.
- Mobile defaults: Medium graphics, render size capped at 1080p, auto-pause when the app is hidden or the phone is rotated to portrait.
- Large tappable menus; audio unlock on touch for iOS. Add ?touch=1 to the URL to force touch mode.

## v1.4 - Sprite detail

- Sir Flurry: mouth of coal, eyebrows, earmuffs, twig fingers, boots, scarf stripes, snowflake flecks.
- Gingerbread, nutcracker and robot enemies: faces, icing trim, gumdrop buttons, epaulettes, boots, wheels, antennae, claws.
- Frost Baron: crown, spiked back, ice fingers, teeth, chest gem.
- Pickups: lights get sockets and sparkle cores, gifts get ribbons and lids, stars get five points and a bright core.

## v1.3 - Graphics tiers and 10x scenery

- Six graphics tiers: Potato, Low, Medium, High, Ultra (default), Supercomputer. Each scales render resolution, MSAA, shadow map size, bloom, texture resolution, anisotropy, snow density, fog and scenery density.
- Instanced scenery system (`src/game/scatter.ts`) and per-level detail passes (`src/levels/detail.ts`): pines, rocks, mounds, houses, canes, lollipops, presents, lamps, snowmen, icicles, crystals, pipes, tanks, gears, fireflies and more. Roughly 10x the previous prop count at Ultra.
- Settings menu cycles the graphics tier live; low-FPS advice suggests a lower tier.

## v1.1 - 100 improvements

## Movement and mechanics

1. Ground pound: press Roll in the air to slam down
2. Ground pound shockwave breaks nearby crates and stuns or defeats enemies
3. Ground pound can damage the Frost Baron
4. Spin glide: spinning in the air slows your fall
5. Ledge assist: you step up onto edges you barely miss while rising
6. Snappier air control
7. Hold Jump while bouncing off crates for a higher bounce
8. Hold Jump while stomping an enemy for a higher bounce
9. Hat magnet: a dropped hat flies to you when you are close
10. Spring pads that launch you skyward
11. Crumbling platforms that shake, fall, and return
12. Hot cocoa pickups that fully cool your melt meter and restore your hat
13. Combo system: chain 3+ crate or enemy hits for bonus lights
14. Floating popups for combos, bonus lights and cocoa
15. Enemies squash flat when defeated
16. Footstep dust puffs while running
17. Snow spray trail while rolling
18. Hat leaves a sparkle trail when knocked off

## HUD and menus

19. Level timer
20. Best time saved per level and shown while playing
21. NEW RECORD banner on the clear screen
22. Flawless bonus: no deaths adds +5% completion
23. Death counter per level
24. Level progress bar
25. Graphical melt meter
26. HAT indicator blinks red when you have no hat
27. Golden stars counter
28. Red screen flash when hurt
29. 30. Screen vignette
30. Optional scanlines
31. FPS counter (F3 or Settings)
32. Level title card with GET READY
33. On-screen controls hint line
34. Boss health bar changes color by phase
35. Credits screen
36. Title screen shows progress and version
37. Pause screen shows time, deaths and collection stats
38. Reset progress now asks for confirmation
39. Mouse support in all menus
40. Menu help text
41. Click anywhere on the title screen to start

## Options and systems

42. Fullscreen toggle (F)
43. Mute toggle (M)
44. Screen shake on/off setting
45. Reduce motion setting (no shake, flash, FOV kick, look-ahead or wobble)
46. Difficulty setting: Easy (extra lives, checkpoint shields), Normal, Hard (fewer lives, faster melt and snowball)
47. 49. Game pauses automatically when the window loses focus
48. Gamepad rumble on hits and big impacts
49. Friendly message if WebGL is unavailable
50. Save data is validated and versioned
51. Retry level key (R)
52. Camera FOV kicks out while rolling
53. Camera look-ahead in the direction you move

## Audio

54. Footstep sounds
55. Landing thud
56. Spring boing
57. Crumble rumble
58. Hot cocoa jingle
59. Ground pound slam
60. Rising-pitch combo sound
61. Level start sound
62. Light pickups rise in pitch when collected in a streak
63. Wind ambience outdoors
64. Music speeds up through the boss phases
65. Chase music speeds up as the snowball gets closer
66. Music is muffled while paused
67. Boss intro sting

## Visuals

68. Blob shadow under the player
69. Blob shadows under enemies
70. Collectible lights twinkle
71. Collectible lights have glow halos
72. Gift boxes have bows
73. Confetti burst at the finish gate
74. Checkpoint bells swing when activated
75. Pulsing aurora
76. Snowfall density tuned per level
77. Golden aura under the boss when he is vulnerable
78. Boss arena fog shifts from blue to purple to red as the fight escalates
79. Boss and screen flash white when you hit him
80. Boss death explosion and confetti
81. Ring of rotating ice crystals around the boss arena
82. Chimney smoke on the rooftops
83. Animated spinning gears in the toy factory
84. Sparks from the factory pistons
85. Hub: snow mounds
86. Hub: crowd of snowmen
87. Hub: spinning ornament centerpiece
88. Hub: giant Christmas tree behind the portals
89. Candy Cane Canyon: gumdrops lining the canyon
90. Candy Cane Canyon: lollipops

## Level content

91. Hub tutorial signs near the spawn point
92. Candy Cane Canyon start signpost
93. Hub portals show a spinning medal for a golden star or 100%
94. Extra checkpoint on the second Candy Cane Canyon pad
95. Hot cocoa placed in Candy Cane Canyon, Chimney Chase and Toy Factory
96. Hot cocoa appears in the boss arena after you hit the Baron
97. Spring pads with light rewards in Candy, Chimney and Factory
98. Crumbling platforms in Candy stepping stones, Chimney tops and Factory
99. Extra fire pit in the Factory side-scroller
100. More light trails in Chimney Chase


## v1.2 - graphics overhaul

- HD renderer: up to 720p internal resolution with 4x MSAA, half-float HDR target
- Real-time dynamic shadows that follow the player (soft PCF)
- Bloom on lights, portals and glowing objects, plus ACES tone mapping, color grading, vignette and film grain
- Smooth shading, higher-poly characters and props, glossy ice/candy/metal materials
- 128px textures with fine grain, mipmaps and anisotropic filtering
- Crisp outlined text labels in the world
- New sky: moon with halo, layered snowy mountains and a pine-forest horizon
- Snowier trees with caps, snow lips on platforms, soft round particles
- Animated swirling portals with sparkles, redesigned snowman hero (face, cheeks, holly hat)
- Settings: VISUAL STYLE switch between HD and the old RETRO PS1 look
