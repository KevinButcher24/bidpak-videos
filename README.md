# How To Bid That? Video Pipeline

Turns one approved `episode.yaml` into two finished videos of BidPak being used, with Kevin's HeyGen twin in a circle bubble.

```
episode.yaml + avatar.mp4 ──► timing ──► recorder ──► compositor ──► QA
                               (A2)        (B)          (C)          (D)
```

**One command** (once the episode folder has an approved `episode.yaml` and `avatar.mp4`):

```bash
./run-episode.sh EP01-200A-service-upgrade
```

Output goes to `output/<id>/`: `EPxx_16x9.mp4`, `EPxx_9x16.mp4`, `EPxx.srt` (YouTube captions), `thumbnail.jpg`, `qa-report.md`, `qa-contact-sheet.jpg`.
Add `--skip-record` to reuse an existing `screen.mp4` (for example, after a caption tweak).

## Stage by stage

| Step | Command | Makes |
|---|---|---|
| A. Avatar | Render in HeyGen from Claude chat (see below) | `avatar.mp4` (+ `avatar.srt`) |
| A2. Timing | `npm run timing -- <id>` | `timing.json`, `work/words.json` |
| B. Recorder | `npm run record -- <id>` | `screen.mp4`, `screen-timing.json`, `actions.log` |
| C. Compositor | `npm run compose -- <id> [--16x9\|--9x16]` | the videos, `.srt`, thumbnail |
| D. QA | `npm run qa -- <id>` | `qa-report.md`, contact sheet |
| Discover | `npm run discover -- --url /projects` or `-- --episode <id> --upto s2` | `discover/*.png` + `*.aria.yaml` (roles and names to click) |
| Login | `npm run login` | saved session in `.auth/` |
| Login with Google (own computer) | `npm run login:google` | opens Chrome; you sign in; saved session in `.auth/` |

## Short vertical cuts

`npm run short -- EP02-kitchen-remodel-short` builds a 30 to 45 second vertical cut from existing recordings, in the hot tub video's style:
Kevin full frame, cards sliding in at the top, word-by-word captions, light music and a Book A Demo end card. Everything is described in
`episodes/<id>/short.yaml` (which seconds of which recording, what each clip says, and the cards). QA runs at the end, or alone with `npm run qa -- <id>`.
The source videos, screen recording and music are too big for git; `short.yaml` says where each one comes from.

## Key design decisions

- **Caption text always comes from the approved script.** a local speech model supplies only the *timing* (word-level; on EP01 it was 0.2–0.4 s more precise than HeyGen's line-level `avatar.srt`, which is the fallback, or forced with `npm run timing -- <id> --srt`). The script is matched to the voice word by word, so a mis-hearing like "Bitpack" can never reach a caption. Timing fails loudly if a segment can't be found in the voice.
- **Shorthand in captions only.** The voice says "two hundred amp"; captions show "200A". Rules are in `src/lib/brand.ts` (`DEFAULT_CAPTION_REWRITES`); add per-episode ones under `caption_rewrites:`. Brand fixes ("BidPak", no `"` symbol, "Inch") are applied automatically and checked again in QA.
- **The bubble never covers the totals.** List the totals panel (and anything else that must stay visible) under `protect:` in `episode.yaml`. The bubble then moves to bottom-left (250 ms slide) in any segment where it would cover them, and also when a segment's `focus` rectangle sits in the corner.
- **Sync:** each segment's clicks start at that segment's narration time. If a segment's clicks finish early, the screen holds (frozen frame). If they run long, `actions.log` records it and the compositor speeds up just that stretch of screen so the next segment still lines up. QA flags anything sped up by more than 1.25×, which means that segment's click path needs trimming.

## episode.yaml extras (beyond the spec)

```yaml
cta: "Try it free at bidpak.com"        # outro text (default shown)
protect: [{ x: 1240, y: 860, w: 640, h: 200 }]   # bubble never covers these (1920x1080 coords)
highlight_words: ["permit,", "profit."] # shown in yellow in captions (rewritten shorthand is yellow too)
caption_rewrites: { "four hundred amp": "400A" }
cleanup:                                # run after recording, not filmed: delete the demo project
  - goto: /projects
  - click: { role: button, name: "Delete" }
segments:
  - id: s1
    bubble: left                        # optional manual override (landscape)
    actions:
      - zoom: { role: region, name: "Totals" }   # vertical cut zooms here (max 3x); or give {x,y,w,h}
      - click: { role: button, name: "Save", within: { role: dialog, name: "New Project" } }
      - click: { text: "Delete", nth: 1 }
```

## Stage A: HeyGen render settings

Render the **full narration as one take** (all segments, in order, exact approved wording) with:

- Avatar look **Kevin James -- 2** (`8aee702324624c1b81972a05290034bf`), voice **Kevin James -- 2** (`16728196a4b54cd98a578cb9b1f83a77`, engine `heygen_voice`, model `heygen-voice-1`)
- **Voice speed 0.9** (`voice_settings.speed`). Kevin's pick: at 1.0 the twin runs ~211 words/min and sounds rushed; 0.9 is ~190 words/min
- 16:9, 1080p, background solid `#00B140`
- **Captions turned on** so HeyGen returns a subtitle file. Save it as `avatar.srt`. The Dec 8 test had none; the pipeline falls back to a local speech model, which works fine (it's actually more precise).
- Numbers spelled the way they're spoken ("two hundred amp")
- Script length: at 0.9 speed, 2–3 minutes needs roughly **380–560 words** of narration

Note: the "Kevin James -- 2" look stands in his own room (teal wall, whiteboard). The green only fills the sides, so the bubble shows his room behind him, which looks good. Keying stays on in case a future look has a full green background.

HeyGen's API is billed separately from plan credits: don't switch the pipeline to the API without Kevin's OK.

## Setup (fresh machine)

```bash
npm install
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
cp .env.example .env    # then fill in the demo login
```

Needs ffmpeg (with libass/freetype), Node 22, Python 3.11+, and Chromium for Playwright 1.63 (`npx playwright install chromium` if not preinstalled).
Network: the speech model downloads once from huggingface.co (and us.aws.cdn.hf.co); HeyGen files come from files2.heygen.ai.

## Tests without BidPak

- `episodes/TEST-dec8`: the Dec 8 HeyGen test with a labelled stand-in screen (compositor test, Phase 1).
- `episodes/MOCK-recorder`: the same voice driving a local mock app (`node test/mock-app/server.mjs`, then run with `BIDPAK_URL=http://localhost:4777 BIDPAK_EMAIL=x@example.com BIDPAK_PASSWORD=x`) to test the recorder (Phases 2–4).

## Known limits / next steps

- Captions are centered. If BidPak's real totals sit bottom-center, captions may also need a `protect`-style dodge. Check after the first real recording.
- Playwright's built-in recorder produces fairly soft video. If BidPak's small text looks fuzzy in Phase 2, switch to a higher-quality screencast capture.
