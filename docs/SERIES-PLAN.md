# Video series plan (Dec 9, 2026)

All series use the same pipeline (HeyGen twin in the bubble, live BidPak screen, captions, landscape + vertical).
**On hold until the new BidPak UI is released to app.bidpak.com** (see STATUS.md).

| Series | Purpose | Audience | Typical length |
|---|---|---|---|
| How To Bid That? | Bid one real job; money spots | electricians, social | ~1:45 |
| BidPak Demo | the whole flow in one pass: project → take-off → proposal → schedule → PO/work order → invoice | prospects (website, sales follow-up) | 2–3 min |
| BidPak How-To (feature tutorials) | one feature, step by step | new and current customers (help center, onboarding) | 1–3 min each |

## How-To episodes, first list
| Episode | What's mapped already | Still to map |
|---|---|---|
| How to build an assembly | Assemblies page; "Create Assembly"; the 4-step wizard (Info → Symbol → Tags → Components) seen when copying one; components get − / + counts | the blank "Create Assembly" path; adding components in the wizard; where it shows up afterwards (My Assemblies) |
| Schedule | project has a **Schedule** tab; sidebar **Company Calendar** | everything inside |
| Purchase Order | project has a **Purchase Order** tab; sidebar **Purchase Orders** | everything inside |
| Work Order | not seen yet in the project tabs (Details, Design, Proposal, Schedule, Purchase Order, Invoice) | where it lives; may be part of the new UI |

## Pipeline changes needed
- **Series name on the title cards.** "How To Bid That?" is hard-coded in `src/compositor/assets.ts` (intro card, vertical header, outro) and `src/lib/brand.ts`. Add `series:` to episode.yaml (default "How To Bid That?").
- **Tutorials need data to exist first.** e.g. a PO or schedule needs a project with a bid. Build it in `setup:` (off camera), delete it in `cleanup:`.
- **Longer videos cost more HeyGen credits** (~40 per 1:47 render, so a 3-minute demo is ~70). Approve scripts before rendering.
- **Script with a screen check first**: about 5 s of narration per catalog item added, plus about 3 s per count change; avoid slow catalog searches on camera (use My Assemblies / Favorites).

## Questions for Kevin
- Demo: one 2–3 min video, or a short teaser plus a longer full walkthrough?
- Tutorials: where will they live (YouTube, help center, in-app)? Changes the length and the outro text.
- Which features changed in the upcoming UI release? Map those first.
