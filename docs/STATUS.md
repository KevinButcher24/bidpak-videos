# Project status (handoff between sessions)

_Last updated: Dec 30, 2026_

## Where each video stands
All pipeline work up to Dec 25 is combined in this copy. Start new episodes from `main`.

| Episode folder | Script | Voice timing | Where it stands |
|---|---|---|---|
| `EP01-200A-service-upgrade` | approved | real | Both cuts built Dec 9 on the old BidPak screens. Click paths need a re-check before recording again |
| `EP02-kitchen-remodel` | approved Dec 24 | real | Both cuts built Dec 25; waiting for Kevin's feedback |
| `TEASER-schedule-work-orders` | approved Dec 9 | real | Click paths mapped Dec 10 in Kevin's account. No finished cut is noted here |
| `TRAINING-1-service-call` | approved Dec 10 | **estimate** | HeyGen render id is in episode.yaml. Get avatar.mp4, run `npm run timing`, then record |
| `TRAINING-2-enhancement-project` | approved Dec 10 | real | Needs the kitchen clip below before the videos can be built. No finished cut is noted here |

**Kitchen clip for Training 2:** `ots-options-kitchen.mp4` (13 s, 11 MB) is kept out of the repository because of its size.
It is in the Claude project's files at `video-pipeline/ots-options-kitchen.mp4`, and still on the branch
`claude/vigilant-faraday-lep8en`. Put it in `episodes/TRAINING-2-enhancement-project/` before `npm run compose`.

## Done
- Pipeline built: timing, recorder, compositor, QA, `run-episode.sh` (see README).
- Phase 1 passed: compositor tested with the Dec 8 HeyGen test (`episodes/TEST-dec8`).
- Recorder tested end to end against a local mock app (`episodes/MOCK-recorder`, `test/mock-app/server.mjs`).
- Logo: `assets/bidpak-badge.png` (round badge, used on navy cards) and `assets/bidpak-logo.png` (wide, light-background).
- EP01 script **approved** by Kevin (`episodes/EP01-200A-service-upgrade/episode.yaml`).
- Voice speed standard: **0.9** (Kevin's pick). EP01 re-rendered at 0.9: HeyGen video id `5fb3018425f8e125a22b98e4ebc387e4`.
- Cloud environment **bidpak-videos**: allows app.bidpak.com, login.bidpak.com, files2.heygen.ai, huggingface.co, us.aws.cdn.hf.co. Kevin added `BIDPAK_EMAIL` / `BIDPAK_PASSWORD` as environment variables there.

- EP01 screens mapped (`docs/EP01-screen-map.md`). Kevin picked **option c**: demo assembly **"200A Overhead Service Upgrade"**
  (copy of "Service Upgrade — 100/125A to 200A, Overhead" without the surge and permit lines) is under My Assemblies.
  "Replace Meter Base — 200A" and "Whole-House Surge Protector — Type 2, 2-Pole, Panel Mount, Generic" are starred (Favorites)
  so no slow catalog searches happen on camera. Kevin OK'd showing demo pricing.
- EP01 click paths written; recorder runs clean (all segments ≤ 1.13x) and cleanup deletes the demo project and customer.
- EP01 landscape + vertical cuts built (`output/EP01-200A-service-upgrade/EP01_16x9.mp4`, `EP01_9x16.mp4`, 107 s). Vertical uses per-segment focus + zoom steps. s4 plays at ~1.7x (Kevin OK with it).

## EP01 on the new screens (on hold since Dec 9, 2026)
Kevin wanted the new BidPak UI in the videos. EP02 was recorded on web.bidpak.com, which has the latest release.
EP01 still shows the old UI. If Kevin wants it redone:
1. `npm run login`, then re-run `npm run record -- EP01-200A-service-upgrade`. The click paths and zoom areas were mapped on the
   old UI and may break or land in the wrong place. Fix them (`npm run discover`), then rebuild EP01 if Kevin wants it on the new UI.
2. Update `docs/EP01-screen-map.md` for anything that moved.
3. Next episode: draft the script with a screen check first (about 5 s of narration per catalog item added, plus about 3 s for a count change).

## Steps for building an episode (written for EP01)
1. If `episodes/EP01-200A-service-upgrade/avatar.mp4` is missing (it is gitignored), download the 0.9 render from HeyGen
   (video id above, `get_video` → `video_url`, plus `subtitle_url` → `avatar.srt`), then `npm run timing -- EP01-200A-service-upgrade`.
2. `npm run login`: sign-in is Auth0 at login.bidpak.com ("Email address", "Password", "Continue"). If other hosts get blocked inside the app, add them to the environment.
3. `npm run discover -- --url /` and explore: map the screens EP01 needs (projects list, new project, assemblies/catalog, editing quantities, work packages, permit/inspection items, options, proposal).
4. Write EP01's click paths, `focus` rectangles and `protect` (where the totals sit) in episode.yaml. Keep each segment's clicks inside its narration time (timing.json). QA flags speed-ups above 1.25x.
5. Add `cleanup:` steps to delete the demo project after recording.
6. `./run-episode.sh EP01-200A-service-upgrade` → send Kevin the landscape video (Phase 2/3/4 check), then the vertical (Phase 5).
7. Check Playwright video sharpness on BidPak's small text. If soft, switch to a higher-quality capture.

## Open questions for Kevin
- Feedback on the first EP01 landscape cut.
- s4 says "swap in new breakers" but the screen shows only the extra cable (breakers are already inside the assembly).
- Outro text: default "Try it free at bidpak.com" (not yet confirmed).
- Auth0 app name shows "Bidpak" on the sign-in page (not in videos). Kevin may want to fix it.

## Notes
- Kevin is a non-coder: give plain-English summaries and one video to watch per phase.
- Never use the `"` symbol for inch; always "BidPak". The pipeline enforces this and QA checks it.
- HeyGen renders use plan credits (~40 per EP01-length render). Don't switch to the HeyGen API without Kevin's OK.

## Schedule + Work Order teaser (Dec 9, 2026)
- Kevin asked for a short teaser (~40 s) of Schedule and Work Orders. Script approved Dec 9 (`docs/TEASER-schedule-work-orders-script.md`).
- Kevin's account (with demo data) signs in with **Google**, which can't be done from the cloud container.
  Plan: run from Kevin's computer (Claude desktop app / Remote Control), `BIDPAK_URL=https://web.bidpak.com npm run login:google`,
  Kevin signs in in the Chrome window, then record there.
- Needs an approved project with stages and crew assigned (no new users: invites send emails).

## EP02 Kitchen Remodel (Dec 25, 2026)
- **Both cuts built and sent to Kevin; waiting for his feedback.** QA passed, 1:50 long, fastest screen stretch 1.18x (s6). Not published.
- After the last take, the click that adds the option was moved from s6 to s7 by editing screen-timing.json; episode.yaml matches, but that exact
  order (and the new cleanup wait) hasn't been recorded from scratch yet. After any run, check that the demo project and customer are gone.
- Recorded on web.bidpak.com (demo company JayDreaming Electrical) with the approved script and the grey cap render. Click paths, setup and
  cleanup are in `episodes/EP02-kitchen-remodel/episode.yaml`. Rebuild: `BIDPAK_URL=https://web.bidpak.com ./run-episode.sh EP02-kitchen-remodel`
  (needs avatar.mp4 from HeyGen, id in episode.yaml).
- Numbers on screen: take-off 13.34 hrs, $1,883.90 cost, $2,622.00 price; lighting option $1,718.05; proposal total $4,340.05.
- Invented customer "Maple Lane Residence" and project "Maple Lane Kitchen Remodel"; cleanup deletes both. Nothing is signed or submitted.

### Catalog items used vs. the old proposal's names
| Planned | Used | Why |
|---|---|---|
| Kitchen Counter Outlet — 20A, TR, NMB, Duplex | same, count 6 | exact match |
| Range Outlet 40A + Home Run 40A 75 Ft | Electric Range Circuit — 40A, 240V, NMB, 75 Ft | one line with the outlet and the full run; adding a home run would double count |
| Microwave Circuit — 20A, TR, NMB, Decora, 50 Ft | same | exact match |
| Dishwasher Outlet — 15A, Cord Connected | Dishwasher Circuit — 20A, TR, NMB, Decora, 50 Ft | the outlet has no run to the panel; the script says it does |
| Demolition — 15 Minutes | same, count 8 | the catalog counts it as 12 minutes, so 8 = 1.6 hrs |
| Fish Wire — NMB | Fish Wire — NMB, Per Ft, count 40 | exact match |
| LED Tape Light (dimmable) | Diode LED — Under Cabinet Tape Light, 3000K (4 Cabinets, 25 FT) | complete kit, includes its own dimmer |
| Replace Dimmer — 1-Pole, Decora | same, count 2 | for the kitchen's other lights |

### web.bidpak.com things to know
- **Project tabs are hidden for this login** (Details / Design / Proposal...). The tab row is filtered by the team member's role, and this login's
  team role comes back empty although the user is an Admin. The pages work, so click paths use `goto: "/project/{project}/proposal"` (new in the recorder:
  `{project}` = the open project).
- **Some catalog searches fail** with "Unexpected server error: Cannot return null for non-nullable field Assembly.symbol" (e.g. "LED Tape Light",
  "Dishwasher Circuit"). One catalog item without a symbol breaks every search that finds it. One-word searches often get around it.
- **Favorites shows 7 per page and page 2 doesn't open.** Seven EP02 items are starred on the demo account.
- One search in the catalog pop-up left a blank page (seen once, not repeated).
- A "zz Retired" assembly shows up when searching "Kitchen Counter Outlet". A 32-character work package name kept Submit greyed out (22 was fine).
- Page size (top right) is 110% in EP02 so the take-off rows stay clear of the bubble.
