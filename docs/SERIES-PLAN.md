# Video series plan (Dec 9, 2026)

All series use the same pipeline (HeyGen twin in the bubble, live BidPak screen, captions, landscape + vertical).
**Map and record on web.bidpak.com** (testing server, always has the latest release; same login). Sources:
- `docs/source/demo-outline-canva.md`: Kevin's live kickoff demo outline (Canva), the basis for the Demo video.
- `docs/source/release-notes-2026-12-08.md`: Schedule, Work Orders, Field Dashboard, Timesheets, Roles.

| Series | Purpose | Audience | Typical length |
|---|---|---|---|
| How To Bid That? | Bid one real job; money spots | electricians, social | ~1:45 |
| BidPak Demo | the whole flow in one pass: project → take-off → proposal → schedule → PO/work order → invoice | prospects (website, sales follow-up) | 2–3 min |
| BidPak How-To (feature tutorials) | one feature, step by step | new and current customers (help center, onboarding) | 1–3 min each |

## How To Bid That? script rules: the sales points (Kevin, Dec 10, 2026)
Every How To Bid That? script works these three points in, wherever they fit naturally. They are part of BidPak's sales strategy:
1. **Speed:** how quickly the take-off got built, with a real time where we have one (e.g. "that whole take-off took me about X minutes").
2. **Ease:** how efficient BidPak is to use (a few clicks, labor already built in, changes take seconds).
3. **Done for you:** once the design or take-off is in, everything else is done for you: pricing, labor, the proposal, and after that the schedule, work order and purchase orders.

How to place them:
- One short line each, dropped in where the screen already shows it. No separate sales section.
- Speed fits right after the take-off is built. Ease fits during the edits. Done-for-you fits at the wrap-up, before the call to action.
- Keep the money spots as the main story; these lines support it. Mention a time only if it's true for the take we record.

Example lines (EP01-style):
- "That's the whole service take-off, built in about two minutes."
- "Changes like these take a few seconds, and the price updates as I go."
- "And once the take-off's done, BidPak does the rest: the labor, the pricing and the proposal are already built."

## How-To episodes, first list
| Episode | What's mapped already | Still to map |
|---|---|---|
| How to build an assembly | Assemblies page; "Create Assembly"; the 4-step wizard (Info → Symbol → Tags → Components) seen when copying one; components get − / + counts | the blank "Create Assembly" path; adding components in the wizard; where it shows up afterwards (My Assemblies) |
| Schedule | project has a **Schedule** tab; sidebar **Company Calendar** | everything inside |
| Purchase Order | project has a **Purchase Order** tab; sidebar **Purchase Orders** | everything inside |
| Work Order | on web.bidpak.com: sidebar **Work Orders** (`/work-orders`), Field Dashboard (`/dashboard/field`), Time Cards (`/time-cards`); see release notes | needs an approved project with stages and crew assigned |

## Demo video (from the Canva outline)
The live call is 15–20 min; a video demo should be ~3 min and follow slide 2's flow, one beat per step:
Home morning check (6 cards) → New Project → Take-off (count change, totals move) → Option work package →
Proposal (toggle option, sign) → "One signature unlocks the rest" → Schedule (Gantt) → Work order on the phone →
Purchase order → Invoice / pay online → Budget vs Actual. Each step 10–20 s of narration.

## web.bidpak.com, what's new (Dec 9, 2026)
Sidebar: Home, **Field Dashboard**, Projects, Company Calendar, **Work Orders**, **Time Card**, Purchase Orders, Invoices,
Customers, Assemblies, Components, Templates. Home has the six At A Glance cards, Today On The Schedule and Recent Projects.
Signed in as JayDreaming Electrical: almost no data (one project "Test #2"). The data on app.bidpak.com and on web.bidpak.com are separate.

## Pipeline changes needed
- **Series name on the title cards.** "How To Bid That?" is hard-coded in `src/compositor/assets.ts` (intro card, vertical header, outro) and `src/lib/brand.ts`. Add `series:` to episode.yaml (default "How To Bid That?").
- **Tutorials need data to exist first.** e.g. a PO or schedule needs a project with a bid. Build it in `setup:` (off camera), delete it in `cleanup:`.
- **Longer videos cost more HeyGen credits** (~40 per 1:47 render, so a 3-minute demo is ~70). Approve scripts before rendering.
- **Script with a screen check first**: about 5 s of narration per catalog item added, plus about 3 s per count change; avoid slow catalog searches on camera (use My Assemblies / Favorites).

## Questions for Kevin
- Demo: one 2–3 min video, or a short teaser plus a longer full walkthrough?
- Tutorials: where will they live (YouTube, help center, in-app)? Changes the length and the outro text.
- Which features changed in the upcoming UI release? Map those first.
