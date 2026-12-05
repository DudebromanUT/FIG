# FIG

A family Doom for the iPad and iPhone. Fig, a gray tabby, frees a house full of flies, mice and spiders from the Gloom with love beams. Fig fights smart. Maple the Welsh terrier can't be stopped.

The whole game is one file, `index.html` (about 2.5 MB with the music baked in). No server code, no libraries, no build step needed to play.

## Play it

Open `index.html` in a browser, or host it:

1. Push this folder to a GitHub repository.
2. In the repository: Settings, Pages, deploy from the `main` branch, root folder.
3. Open the Pages address on the iPad or iPhone. In Safari use Share, Add to Home Screen for a full screen icon.

Hold the device sideways.

## Screen time (Book Dude)

On Maddy's iPad, FIG counts against her screen-time clock in [Book Dude](https://github.com/DudebromanUT/book-dude-next). Book Dude's Games tab opens FIG only while her clock is running, and passes the clock in the link (`src/10b_clock.js` lists what the link carries).

- While it runs, the time left shows next to MAP, and on the title screen. At 5 minutes and again at 1, a message says to find a stopping place.
- When it runs out, or a grown-up stops it, the level stops behind a THAT'S TIME screen with a button back to Book Dude. Her run is saved at the start of the level she was on, the way FIG always saves.
- A grown-up pausing the clock pauses the game until they start it again.
- Every 30 seconds FIG reads the newest alert on her ntfy topic (the one Book Dude's screen-time alerts and the Fig-o-Clock use), so a pause, more minutes or a stop from a grown-up's phone reaches it. With more time she keeps playing right where she was.
- Once Book Dude has opened FIG with her clock, playing as her on that device without one asks her to open FIG from Book Dude. Anyone else in the family plays as always, and so does any device that has never had her clock (a grown-up's phone, a computer). If FIG is on her iPad's Home Screen as its own icon, remove it, so FIG opens from Book Dude.

## Family leaderboard (Supabase)

Until this is set up, scores are saved on each device. To share one board across devices:

1. In Supabase open the SQL Editor, paste all of `supabase.sql`, and run it. It creates the `fig_scores` table and its access rules. It is safe to run twice.
2. Open `src/00_config.js` and fill in the one config line:

   ```js
   const SUPABASE = { url: 'https://YOURPROJECT.supabase.co', anonKey: 'YOUR_ANON_OR_PUBLISHABLE_KEY', table: 'fig_scores' };
   ```

3. Run `node build.js` to rebuild `index.html`, then commit and push.

You can skip step 3 by editing the same line near the top of the script inside `index.html`, or by building with environment variables: `SUPABASE_URL=... SUPABASE_ANON_KEY=... node build.js`.

**Only the anon (public) or publishable key goes in this file.** It ends up in a public web page. Never put the `service_role` key or any `sb_secret_` key here.

What the public key can do, enforced by `supabase.sql`: read scores and add a score. It cannot change or delete one. The table also rejects impossible rows (bad level ids, absurd scores, blank names, backdated times). A determined person with the public key could still post a made up score, which is normal for a browser game; delete it from the Supabase dashboard if it ever happens.

Scores earned offline are queued on the device and sent the next time the leaderboard opens. Runs that used a cheat code are never posted.

## Music

The soundtrack is from the [Freedoom project](https://github.com/freedoom/freedoom), a free, openly licensed set of game data for the Doom engine. The 39 tracks in `music/` are its Phase 1 MIDI files (one per level, plus title, intermission and victory), unmodified. They are under the 3 clause BSD license in `music/FREEDOOM-LICENSE.txt`, and every composer is listed in `music/FREEDOOM-CREDITS-MUSIC.txt`. Keep both files with the music when you deploy. This is not the original Doom soundtrack, which is not free to use.

Browsers cannot play MIDI, so `src/08b_midi.js` reads each file and performs it on a small built in synthesizer. It sounds like a chiptune band covering the songs, not like a real sound card.

**Deploying:** nothing extra to do. `node build.js` bakes the tracks into `index.html`, with the Freedoom license and composer list in a comment at the top of the script, so the one file plays the music wherever it is hosted. The title screen shows a build stamp and FREEDOOM MUSIC ON in the bottom corner when it is working. (`NO_EMBED=1 node build.js` makes a small page that loads `music/*.mid` from the site instead.)

## How it relates to Doom

The rules come from id Software's released source, [id-Software/DOOM](https://github.com/id-Software/DOOM) (`linuxdoom-1.10`). No Doom art, sound, music or maps are used; everything you see and hear is drawn and synthesized in code.

| From the Doom source | Where it lives here |
| --- | --- |
| `m_random.c` random number table | `src/01_core.js`, used for every combat roll |
| `info.c` weapon state timings (tics at 35 a second) | weapon `rate` values in `src/02_content.js` |
| `info.c` monster health, pain chance, speed, missile speed and damage | `MONS` and `PROJS` in `src/02_content.js` |
| `p_pspr.c`, `p_enemy.c` damage rolls | `dmg` ranges, rolled as `(P_Random() % n + 1) * step` |
| `p_inter.c` ammo and pickup amounts, armor (one third or one half of damage saved) | `src/06_game.js` |
| `p_map.c` 24 unit step limit, things stand on the highest floor they touch | `STEP_MAX`, `stepBlocked`, `floorUnder` |
| `p_plats.c` lifts: lower, wait three seconds, raise | `updateLifts` |
| `p_sight.c`, `P_AimLineAttack` sloped sight lines and vertical auto aim | `castRay`, `hitscan` |
| `p_user.c` thrust and `p_mobj.c` friction (run speed near 16.7 units a tic) | `updatePlayer` |
| `f_wipe.c` screen melt | `startMelt`, `updateMelt` in `src/10_ui.js` |
| `r_segs.c`, `r_plane.c` upper and lower walls, floor and ceiling clipping | `renderView` in `src/05_render.js` |

| Doom | Fig |
| --- | --- |
| Fist, chainsaw | Paw Pats, The Groomer |
| Pistol, shotgun, chaingun | Love Blaster, Hug Shotgun, Cuddle Gatling |
| Rocket launcher, plasma rifle, BFG 9000 | Big Heart Launcher, Love Laser, B.F.G. (Big Fluffy Glow) |
| Zombieman, shotgun guy, imp | Housefly, horsefly, house mouse |
| Demon, spectre, lost soul, cacodemon | Pinkie, shadow mouse, bluebottle, bloatfly |
| Baron of Hell, Cyberdemon, Spider Mastermind | Wolf spider, The Big Cheese, Mama Longlegs |

The look: the Gloom is turning the house into a dungeon. `src/04b_dungeon.js` redraws every house texture at 128 pixels and lets masonry take it over block by block, rooms are dim, and flickering braziers carry the light.

Differences from real Doom worth knowing: levels are generated from a seed on a grid (every player gets the same layout for a given level, so the leaderboard is fair), each grid cell has its own floor and ceiling height instead of free form sectors, and doors slide sideways.

## Controls

Left thumb moves, right thumb looks, hold FIRE. Weapons are along the top. MAPLE fills as Fig gets hurt. Keyboard: WASD or arrows, Space to fire, 1 to 7 for weapons, Z for Maple, Tab for the map, Esc to pause. 

Bluetooth controllers (Xbox, PlayStation, MFi) work in Safari through the browser Gamepad API. Press any button once so Safari notices the controller. The opening TAP TO START screen needs one touch, because browsers only switch sound on after a touch.

| Controller | In the game | In the menus |
| --- | --- | --- |
| Left stick or D pad | Move and strafe | Move the cursor, change sliders |
| Right stick | Turn | |
| Right trigger or right bumper | Fire | |
| A or X | Call Maple, then point her | A presses the highlighted button |
| B or Y | Next weapon | B goes back |
| Left bumper | Previous weapon | |
| Select or Share | Map | |
| Start or Options | Pause | Resume from pause |

Doom cheat codes work from the pause menu: `IDDQD`, `IDKFA`, `IDFA`, `IDCLIP`, `IDDT`, `IDCHOPPERS`, `IDBEHOLDV` (also S, I, R, A, L), plus `GOODGIRL`. Parents: `UNLOCKALL` in Settings opens every level.

## Working on it

```
node build.js              # src/ -> index.html
node tests/test_mapgen.js  # builds and validates all 36 levels
node tests/autoplay.js     # an autopilot finishes all 36 levels in the real engine
node tests/browser.js      # headless Chrome run with screenshots (needs Playwright and Chrome)
node tests/music_probe.js  # measures music and effects loudness and how much sits above 200 Hz
node tests/midi_menu.js    # Freedoom music loads and plays over local HTTP, menu screenshots
node tests/sfx_probe.js    # plays each effect and measures its loudness
node tests/gamepad.js      # menus and pause driven by a simulated controller
node tests/clock.js        # Book Dude's screen-time clock: time left, nudges, time's up, a grown-up's pause and more time
node tests/supabase_e2e.js # leaderboard round trip against a local Postgres loaded with supabase.sql
```

## License

Because the game rules are ported from the GPL release of the Doom source, this project is licensed under the GNU General Public License, version 2 (see `LICENSE.TXT`). The music in `music/` is the Freedoom project's, under its own BSD license. Doom is a trademark of id Software; this is an unofficial fan project and is not affiliated with or endorsed by id Software or its owners.
