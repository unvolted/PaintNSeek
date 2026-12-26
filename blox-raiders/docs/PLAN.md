# Blox Raiders: technical plan (phase 0)

Written 26 December 2026. No game code exists yet. Measurements from the videos are in `VIDEO_NOTES.md`.

## 1. Status

**Studio is not connected to this session.** The session runs in the cloud, and the Roblox Studio server accepts only local connections. The logic modules can be written and unit tested here with the Luau command line tool, but movement, shooting and network behaviour cannot be tested without Studio.

**Received:** one RIVALS clip (gun feel, row 1), two ARC Raiders clips (rows 3 and 4, in part) and two Backrooms images (row 5, lighting and room shapes). **Missing:** row 2, because the RIVALS clip shows no clear slide to measure, and Backrooms sound.

## 2. Architecture

- **Movement.** `AuthorityMode = Server`. Each ability (sprint, slide, slide jump, mantle, dash) is a plain Luau module that receives state and input and returns a velocity. A thin adapter connects these modules to the Character Controller Library, so the library can be replaced without a rewrite.
- **Shooting.** Fire is an `InputAction`, and the server reads the aim from `Player:GetCameraState()`, which Roblox synchronises with other input. The client therefore sends no origin or direction, which is stricter than section 12 of the brief. If this proves unreliable, the remote event in the brief is the alternative.
- **Hit detection.** The server stores 200 ms of hitbox positions for each character and casts the ray against a rewound copy in a separate `WorldModel`. Effects run in `RenderStepped` and can be cancelled if the server disagrees.
- **State.** Attributes on a character replicate to every player, so they hold only what others must see. Ammunition, stamina and inventory go to their owner alone.
- **Data.** ProfileStore holds the stash. Every item has a unique ID, and each raid record closes once, as extracted, died or refunded. Raid details pass through MemoryStore under the `ReservedServerId`.
- **Characters.** All rig code uses `AnimationConstraint` joints, because Roblox removes the older joints from R15 avatars on 18 February 2027.

## 3. Main risks

| Risk | Evidence | Response |
|---|---|---|
| **Custom abilities cannot be published yet** | The Custom Abilities API is a Studio beta. Published use needs approval from Roblox through a form, and updates have already broken older code. | You apply now. The adapter allows the same modules to run on `ControllerManager` directly. Decision point: end of phase 1. |
| **Network use exceeds 100 KB/s** | Developers report 20 to 50 KB/s in near-idle templates, and 100 KB/s with four players when attributes change every frame. With 12 players the budget is about 9 KB/s for each opponent. | Measure in phase 1, before other systems depend on it. Fallback: client-owned movement with server speed checks, and the same weapon code. |
| **No built-in rewind for shots** | A Roblox engineer confirmed the gap in May 2026, and the current documentation describes no such feature. | Our own rewind, tested at 100 ms and 200 ms against moving targets. |
| **Rollbacks cause frame hitches** | An open bug report measures 15 to 31 ms for each heavy rollback when the client is under load. | Small simulation functions, few predicted objects, and entities that are never predicted. |
| **12-player test** | Studio simulates at most 8 clients on one computer. | 8 clients first, then a private test with 12 people. |

## 4. Questions and actions for you

1. **Studio.** Please start the next session with Claude Code on the computer that runs Studio. In Studio, open Assistant, then Manage MCP Servers, turn on "Enable Studio as MCP server" and select Claude Code under Quick connect.
2. **Beta access.** Please submit the Character Controller Library form ([forum topic, post 61](https://devforum.roblox.com/t/4863739/61)). In Studio, also enable the beta features "AvatarAbilities Character Controller Library" and "New Device Simulator". The second one contains the latency tool.
3. **Conflicts.** Do you accept the five proposals in section 6?
4. **Game title.** "Blox Raiders" is close to ARC Raiders, and section 12 forbids its names. Do you want to keep the title or choose another before publication?
5. **Repository.** This plan is in a `blox-raiders` folder of the PaintNSeek repository. Do you want a separate repository for the game?
6. **Movement video.** Can you send a RIVALS clip that shows several slide jumps? Without one, the values in your movement table are used as written.

## 5. Map: The Backrooms

![Map](map.png)

The brief asks for 1,000 studs on a 32-stud grid, which does not divide evenly, so the plan uses **1,024**. The layout has 63 rooms on three levels. A script (`tools/layout.py`) checks it, and all 20 checks pass.

- **Not linear.** Rooms have 3.9 two-way exits on average and never fewer than two. No single room can divide the map. Every spawn has two fully separate routes to all four lifts. The nearest lift is 11 to 34 seconds away at running speed.
- **Verticality.** Floors are 20 studs apart. The four outer combat zones connect both upward and downward. Twelve one-way drops, such as the floor pits in your second image, give a fast descent with a loud landing. The lifts are divided between the levels: one upper, two main, one lower.
- **Cover.** One slide jump carries a player about 20 studs. Open ground between cover is therefore at most 28 studs in offices and 40 in long halls. Cover has two standard heights: 4 studs, which protects a crouching player, and 8 studs, which blocks sight.
- **Fair high ground.** Every upper position has two or more ways up and can be hit from below. No upper position may watch a lift door without being visible from a second approach.
- **Depth.** Risk rises toward the centre. The Manager's Office has seven key card doors on three levels, and its only free link is a one-way exit into the tunnels.
- **Long sight lines.** Three halls of 150 to 200 studs suit the marksman guns. Each has a side entrance every 64 studs and a parallel route on another level.

The script tests connections and distances only. Cover, sight lines and balance need play tests on a grey version in phase 2.

## 6. Conflicts in the brief, with proposed answers

| Conflict | Proposal |
|---|---|
| A lift called just before 14:30 would finish after 15:00, when everyone inside dies. | At 15:00 every open lift closes at once, and the players inside extract. |
| A Hard Hat lets a Light Vest survive an Overseer headshot with 2.8 health, and a Medium Vest with 6.85. | Keep the numbers. The one-shot rule applies to players without a helmet. |
| If player A drops a gun, B extracts with it and the server then crashes, a refund to A creates a duplicate. | The refund omits any item ID that another player has already extracted. |
| Some names come from sources that section 12 forbids: Almond Water (Backrooms wikis), and Shield Recharger, Surge Recharger and Safe Pocket (ARC Raiders). | Rename to Break Room Tonic, Battery Pack, Surge Pack and Locked Drawer. |
| The Double Shift is Common, yet two close blasts defeat every vest in 0.35 s. No other gun is as fast against vests. | Keep the number and review it with phase 4 data. |

The damage formula reproduces all 16 values in your table, and the Overseer result of 14.5 health is correct.

## 7. Phase 1: what will be measured

The phase delivers the test room, all movement, three guns and the network test. The report will state data received per player, rollback rate, server frame rate and hit agreement between client and server, each at 0, 100 and 200 ms of added latency. Movement values will be compared with the table in section 6 of the brief.
