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

## Blocked (Dec 9, 08:45 UTC session)
- **Demo login rejected.** Auth0 at login.bidpak.com answers "Wrong email or password" (HTTP 400) for the `BIDPAK_EMAIL` / `BIDPAK_PASSWORD` set in the bidpak-videos environment. The full password reached the form; the values have no stray spaces or quotes. Stopped after 2 tries to avoid an Auth0 lockout. Likely causes: wrong password saved, or that address signs in with "Continue with Google" (no Auth0 password). Fix: Kevin saves a working email/password for the demo company (ideally a dedicated demo user, not his own Google login) in the environment settings, then start a new session.
- `cdn.auth0.com` is blocked (sign-in page looks unstyled). Harmless for the pipeline: the sign-in is never filmed.
- HeyGen render `5fb3018425f8e125a22b98e4ebc387e4` was still `processing` at 08:43 UTC (created 08:38). Step 1 below still applies once it's done.
- Fixed: `npm run login` pointed at a missing file; it now runs `src/recorder/session.ts`.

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
- Outro text: default "Try it free at bidpak.com" (not yet confirmed).
- Demo pricing: labor rate / markup Kevin is OK showing publicly. Confirm the demo company is set up.
- Auth0 app name shows "Bidpak" on the sign-in page (not in videos). Kevin may want to fix it.

## Notes
- Kevin is a non-coder: give plain-English summaries and one video to watch per phase.
- Never use the `"` symbol for inch; always "BidPak". The pipeline enforces this and QA checks it.
- HeyGen renders use plan credits (~40 per EP01-length render). Don't switch to the HeyGen API without Kevin's OK.
