# Audio plan

**Status: not in use. The owner decided on 2026-12-26 to keep the synthesized audio. Nothing has been generated with ElevenLabs and no credits have been spent.** This plan stays here in case that changes. The game ships audio from the built-in synthesizer (`npm run audio:synth`), which is free and works offline.

## Estimated cost

| Part | Requests | Seconds | Credits | US dollars |
|---|---|---|---|---|
| Sound effects | 39 | 46.1 | 1,013 | 0.37 |
| Music | 5 | 390 | 5,357 | 1.95 |
| **Total for one pass** | 44 | 436.1 | **6,370** | **2.32** |
| Reserve for repeats (25%) | | | 1,593 | 0.58 |

Rates come from the ElevenLabs estimate function: 22.0 credits per second for one effect request with four takes (`eleven_text_to_sound_v3`), 13.7 credits per second for music (`eleven_music_v2_5`). The best takes fill the variations, so three variations cost the same as one. At the last check the account had a limit of 10,000 credits with none used.

## Steps if the owner approves generation later

1. Generate each request with the prompt below. Music uses the instrumental setting.
2. Save the takes as `audio-raw/<name>_<n>.mp3` and `audio-raw/music_<track>.mp3`, after moving the synthesized raw files away.
3. Run `python3 tools/audio/master.py`. It trims, levels, closes the loops and writes `public/audio`.
4. Listen in the game, repeat weak ones, commit the finished files.

No key reaches the browser: generation happens before the build, and the game only loads finished files.

## Sound effects

| Name | Used for | Seconds | Variations | Credits | Prompt |
|---|---|---|---|---|---|
| `jump` | Hero jumps (air jumps play higher) | 0.5 | 3 | 11 | Short springy hop, small coiled spring and cloth, dry, close |
| `land` | Hero lands, louder after long falls | 0.5 | 3 | 11 | Boots landing on cobblestone, short thud with a little grit, dry |
| `slide` | Loop while sliding, pitch follows speed | 3 | 1 | 66 | Leather soles sliding over smooth stone, steady even scrape, seamless loop |
| `splash` | Hero enters water | 1 | 1 | 22 | Small splash into a shallow canal, one hit |
| `w_bees` | Bee Orbit release | 0.7 | 3 | 15 | Small angry cluster of bees passing close, short swell |
| `w_anchor` | Anchor Swing | 0.8 | 3 | 18 | Heavy iron anchor on a chain swung in a circle, one low whoosh with chain rattle |
| `w_letters` | Ricochet Letters throw | 0.5 | 3 | 11 | Stiff paper envelope flicked through the air, crisp and short |
| `w_foghorn` | Foghorn Blast | 1.4 | 3 | 31 | Short comic blast of an old brass ship horn, low and round |
| `w_soap` | Soap Trail starts a new patch | 0.6 | 3 | 13 | Wet soap squirt with small bubbles popping |
| `w_mortar` | Chimney Mortar launch | 0.8 | 3 | 18 | Hollow brick chimney thump, puff of soot, low pop |
| `w_kite` | Lightning Kite strike | 0.8 | 3 | 18 | Quick electric crackle with a small thunder snap |
| `w_ladle` | Boomerang Ladle throw | 0.7 | 3 | 15 | Metal ladle spinning through the air, fluttering whoosh with a light ring |
| `boom` | Explosions and shockwaves | 1.1 | 3 | 24 | Compact brick and dust explosion, warm low end, no long tail |
| `hit` | Weapon hits an enemy | 0.5 | 3 | 11 | Dull knock on hollow wood and porcelain, very short |
| `crit` | Critical hit | 0.5 | 3 | 11 | Bright crack on porcelain with a short metallic ping |
| `death` | Enemy breaks | 0.6 | 3 | 13 | Small household object breaking apart, ceramic and wood bits, short |
| `elite` | Elite enemy arrives | 1.2 | 1 | 26 | Brass bell struck once with a menacing low growl of wood |
| `shoot` | Candlestick fires | 0.5 | 3 | 11 | Small wax fireball puff, soft ignition |
| `hurt` | Hero takes damage | 0.6 | 3 | 13 | Muffled bump and a short surprised rattle, no voice |
| `heal` | Hero drinks tea | 0.8 | 1 | 18 | Warm sip and soft chime, comforting |
| `xp` | XP pickup, rises in pitch with each quick pickup | 0.5 | 3 | 11 | Tiny glass bead tap, clean, single note C6 |
| `coin` | Coin pickup | 0.5 | 3 | 11 | Small brass coin clink, single |
| `level` | Level up | 1.6 | 1 | 35 | Music box flourish going up, clockwork spring winding, bright ending |
| `chest` | Chest opens | 1.6 | 1 | 35 | Old wooden chest unlocks and creaks open, coins shift, short shimmer |
| `item` | Item found | 1 | 1 | 22 | Two warm bell notes with a small ratchet click |
| `shrine` | Shrine used | 1.8 | 1 | 40 | Deep singing bowl with whispering clock ticks |
| `smash` | Urn breaks | 0.7 | 3 | 15 | Clay jar smashing on stone, short |
| `boss_warn` | Boss gate opens | 4 | 1 | 88 | Giant clock groaning awake, heavy gears, three deep chimes |
| `slam` | Boss attack lands | 1 | 3 | 22 | Huge wooden furniture foot stomping on stone, deep |
| `roar` | Boss enters second phase | 2 | 1 | 44 | Clock springs snapping and piano strings struck at once, furious |
| `boss_dead` | Boss breaks | 3 | 1 | 66 | Grandfather clock collapsing, gears scattering, last chime fading |
| `beat` | Metronome beat in the piano fight | 0.5 | 1 | 11 | Single wooden metronome tick, dry |
| `rush` | Rush of enemies begins | 1.6 | 1 | 35 | Many crockery pieces rattling closer, rising |
| `endless` | Timer ends, endless waves begin | 3 | 1 | 66 | Cracked church bell and wind, ominous |
| `revive` | Second Midnight saves the hero | 1.8 | 1 | 40 | Reversed clock chime bursting into a bright strike |
| `player_death` | Hero falls | 2.4 | 1 | 53 | Lantern topples, glass clinks, a clock slowly runs down and stops |
| `ui_hover` | Pointer over a button | 0.5 | 1 | 11 | Soft tiny wooden tick |
| `ui_click` | Button pressed | 0.5 | 1 | 11 | Small brass switch click |
| `ui_buy` | Workshop purchase | 1 | 1 | 22 | Ratchet winding three clicks and a cash drawer bell |

## Music

| Track | Seconds | Tempo | Credits | Prompt |
|---|---|---|---|---|
| `menu` | 60 | 96 | 824 | Instrumental only. Relaxed clockwork ticking in waltz time, soft accordion, plucked strings, round bass. A crooked harbor town at midnight, sleepy, curious, slightly spooky. Seamless loop. |
| `harbor` | 90 | 148 | 1236 | Instrumental only. Fast clockwork percussion, accordion, plucked strings, heavy bass. Rolling sea-town chase, minor key, playful and mischievous, constant drive, seamless loop. |
| `greenhouse` | 90 | 138 | 1236 | Instrumental only. Fast clockwork percussion, accordion, plucked strings, heavy bass. Humid moonlit jungle of glass and leaves, dorian mode, bubbling plucked patterns, sly accordion, seamless loop. |
| `boss` | 75 | 164 | 1030 | Instrumental only. Fast clockwork percussion, accordion, plucked strings, heavy bass. Frantic duel with a giant clock, hammering low bass, stabbing accordion, tolling bell accents, seamless loop. |
| `endless` | 75 | 176 | 1030 | Instrumental only. Fast clockwork percussion, accordion, plucked strings, heavy bass. The night refuses to end: relentless, growing panic, chromatic accordion runs, distorted bass, seamless loop. |

## Mixing rules

- At most 26 effects play together. Each sound also has its own limit and a minimum gap (`src/data/audio.json`). When the mixer is full, a louder sound replaces the quietest one.
- Pitch varies by 6 percent on every play, and the same variation never plays twice in a row.
- XP rises one semitone per quick pickup, up to 16 steps.
- Effects are panned and get quieter with distance. Music is muffled behind menus.
- Music and effects have separate sliders in the settings.
