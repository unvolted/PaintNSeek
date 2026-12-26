"""Writes docs/audio-plan.md from src/data/audio.json. Rates were measured with ElevenLabs cost estimates on 2026-12-25."""
import json, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); D = json.load(open(os.path.join(ROOT, 'src', 'data', 'audio.json')))
FX, FXC, MU, MUC = 21.978, .8, 13.736, .5 # credits and US cents per second; one effect run returns four takes
fs = sum(d['seconds'] for d in D['sfx'].values()); ms = sum(d['seconds'] for d in D['music'].values()); fc, mc = fs * FX, ms * MU
out = f"""# Audio plan

**Status: not in use. The owner decided on 2026-12-26 to keep the synthesized audio. Nothing has been generated with ElevenLabs and no credits have been spent.** This plan stays here in case that changes. The game ships audio from the built-in synthesizer (`npm run audio:synth`), which is free and works offline.

## Estimated cost

| Part | Requests | Seconds | Credits | US dollars |
|---|---|---|---|---|
| Sound effects | {len(D['sfx'])} | {fs:.1f} | {fc:,.0f} | {fs * FXC / 100:.2f} |
| Music | {len(D['music'])} | {ms:.0f} | {mc:,.0f} | {ms * MUC / 100:.2f} |
| **Total for one pass** | {len(D['sfx']) + len(D['music'])} | {fs + ms:.1f} | **{fc + mc:,.0f}** | **{(fs * FXC + ms * MUC) / 100:.2f}** |
| Reserve for repeats (25%) | | | {(fc + mc) * .25:,.0f} | {(fs * FXC + ms * MUC) / 400:.2f} |

Rates come from the ElevenLabs estimate function: {FX:.1f} credits per second for one effect request with four takes (`eleven_text_to_sound_v3`), {MU:.1f} credits per second for music (`eleven_music_v2_5`). The best takes fill the variations, so three variations cost the same as one. At the last check the account had a limit of 10,000 credits with none used.

## Steps if the owner approves generation later

1. Generate each request with the prompt below. Music uses the instrumental setting.
2. Save the takes as `audio-raw/<name>_<n>.mp3` and `audio-raw/music_<track>.mp3`, after moving the synthesized raw files away.
3. Run `python3 tools/audio/master.py`. It trims, levels, closes the loops and writes `public/audio`.
4. Listen in the game, repeat weak ones, commit the finished files.

No key reaches the browser: generation happens before the build, and the game only loads finished files.

## Sound effects

| Name | Used for | Seconds | Variations | Credits | Prompt |
|---|---|---|---|---|---|
"""
out += ''.join(f"| `{n}` | {d['use']} | {d['seconds']} | {d['variants']} | {d['seconds'] * FX:.0f} | {d['prompt']} |\n" for n, d in D['sfx'].items())
out += "\n## Music\n\n| Track | Seconds | Tempo | Credits | Prompt |\n|---|---|---|---|---|\n" + ''.join(f"| `{n}` | {d['seconds']} | {d['bpm']} | {d['seconds'] * MU:.0f} | {d['prompt']} |\n" for n, d in D['music'].items())
out += "\n## Mixing rules\n\n- At most " + str(D['voices']) + " effects play together. Each sound also has its own limit and a minimum gap (`src/data/audio.json`). When the mixer is full, a louder sound replaces the quietest one.\n- Pitch varies by 6 percent on every play, and the same variation never plays twice in a row.\n- XP rises one semitone per quick pickup, up to 16 steps.\n- Effects are panned and get quieter with distance. Music is muffled behind menus.\n- Music and effects have separate sliders in the settings.\n"
open(os.path.join(ROOT, 'docs', 'audio-plan.md'), 'w').write(out); print(f'{fc + mc:.0f} credits', f'${(fs * FXC + ms * MUC) / 100:.2f}', len(D['sfx']), fs)
