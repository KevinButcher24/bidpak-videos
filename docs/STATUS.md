# Project status (handoff between sessions)

_Last updated: Dec 9, 2026_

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

## ON HOLD (Dec 9, 2026)
Kevin is waiting for recent BidPak UI work (several PRs) to be released to app.bidpak.com before making more videos,
because he wants the new UI in them. When it's live:
1. `npm run login`, then re-run `npm run record -- EP01-200A-service-upgrade`. The click paths and zoom areas were mapped on the
   old UI and may break or land in the wrong place. Fix them (`npm run discover`), then rebuild EP01 if Kevin wants it on the new UI.
2. Update `docs/EP01-screen-map.md` for anything that moved.
3. Next episode: draft the script with a screen check first (about 5 s of narration per catalog item added, plus about 3 s for a count change).

## Next steps (Phase 2 onward, on app.bidpak.com demo company)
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
- Kevin asked for a short teaser (~40 s) of Schedule and Work Orders. Draft script is in the chat (not yet approved).
- Kevin's account (with demo data) signs in with **Google**, which can't be done from the cloud container.
  Plan: run from Kevin's computer (Claude desktop app / Remote Control), `BIDPAK_URL=https://web.bidpak.com npm run login:google`,
  Kevin signs in in the Chrome window, then record there.
- Needs an approved project with stages and crew assigned (no new users: invites send emails).
