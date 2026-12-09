# EP01 screen map (discovery, Dec 9, 2026)

Mapped on the demo company **JayDreaming Electrical** (app.bidpak.com) by building a throwaway project
("ZZ Discover Test…") end to end. The test project and test customer were then deleted.
Screenshots (not in git): `discover/ep01-takeoff.png`, `discover/ep01-assembly-parts.png`, `discover/ep01-proposal-option.png`.

## The click path, screen by screen

### 1. New project (s2)
| Step | Screen / URL | Click or type |
|---|---|---|
| 1 | `/project` | link **"New Project"** |
| 2 | `/new/project` "What type of project…" | button **"Service"** (exact) |
| 3 | "Who are you doing the work for?" | link **"New Customer"** (existing ones are test data) |
| 4 | "What type of customer is this?" | link **"Individual"** |
| 5 | `/new/project/customer` | textbox **"Name"** → button **"Submit"** |
| 6 | `/new/project/billing-address` | button **"Skip"** |
| 7 | `/new/project/select-template` "Choose from a template?" | button **"Skip"** |
| 8 | `/new/project/info` | textbox **"Project Name"**; Site Address (required): combobox **"* Street Address"** (Google autocomplete: plain typed text was dropped, only City/State/Zip saved), textboxes **"* City"**, **"* State"**, **"* Zip"** → button **"Submit"** (exact) |
| 9 | `/project/<id>` Details | tab **"Design"** → tab **"Take-off"** |

Steps 2–7 are quick, plain screens. Suggest the recording does steps 1–8 fast or before the narration starts, then films from the Take-off page.

### 2. Take-off page (s2–s6)
- Totals sit **top right**: Labor / Project Cost / Sales Price at about x 1610–1900, y 245–295 (1920×1080). Put that in `protect:`.
- button **"Add Work Package"** → modal textbox (placeholder "Work Package 1") → button **"Submit"**.
- Each work package row: name, edit pencil, delete, checkbox **"Option"**, Time / Labor / Material / Subtotal.
- Under each package: button **"Add Assembly"** and **"Add Component"**. Both open the catalog in a modal: search box is `.ant-modal-body input.ant-input`, press Enter, results take ~5–7 s, then the row's **"Add"** button (`tr:has-text("<name>") button:has-text("Add")`). The modal closes on add.
- Added assemblies and components each get a **count box** (spinbutton with − / +). Typing a count updates every total immediately.
- button **"Collapse All"** gives a clean one-glance view of all packages (good closing shot for s8).

### 3. Assembly detail (s3)
Clicking the assembly name in the take-off opens a dialog: Material, Time, Labor, a **Labor Multiplier** slider, and the full parts list. **Part quantities are read-only here** ("Edit Assembly" is disabled). Good for *showing* the parts; not for changing them.

### 4. Proposal (s7, s8)
- tab **"Proposal"** → row "Proposal / Draft" → button **"edit"** → `/project/<id>/proposal/1?type=Proposal`.
- Long single page: company header, "Proposal For", **Base Bid — Work Packages** (each with price), **Optional — Work Packages** with **"Click to add"**, **Project Summary** (Base Bid, Options Total, Discount, Sales Tax, Grand Total), **Authorization & Signature** (Draw signature / Type name, "Approve Proposal"), Payment Terms, Exclusions, Send (Email/SMS).
- Clicking **"Click to add"** on an option turns it green ("Added to proposal"), adds it to the summary, and the signature line updates ("base bid and 1 selected option for a total of …"). Exactly the s7 moment.
- Content is a centered column (x ≈ 556–1420), so the bubble corners are free.

## Test numbers (demo pricing, as they'd appear on screen)
| Step | Labor | Project Cost | Sales Price |
|---|---|---|---|
| Add "Service Upgrade — 100/125A to 200A, Overhead" | 22.07 hrs | $4,758.21 | $7,704.07 |
| + 15 ft extra triplex | 22.97 hrs | $4,934.61 | $7,986.49 |
| + "Replace Meter Base — 200A" in a "Relocate Meter to Corner" package | 28.04 hrs | $5,903.83 | $9,533.49 |
| Surge protector package marked Option (not in base) | | | proposal: +$452.66 → $9,986.15 |

Labor shows as $130/hr; markup ≈ 62%. **Kevin to confirm he's OK showing these publicly.**

## Catalog items found
| Use | Item |
|---|---|
| main assembly | **Service Upgrade — 100/125A to 200A, Overhead** (alt: Service Replacement — 200A, Overhead) |
| extra cable (component) | Triplex, URD — (2) 4/0 (1) 2/0 AWG AL, Per Ft, Sweetbriar (also SER / SEU 4/0 cable components) |
| meter move | no "relocate meter" item; used **Replace Meter Base — 200A** (5.07 hrs) as a stand-in |
| permit | Permit Fee — Electrical, Service Change (Allowance) |
| inspection | Inspection — Rough-In or Final, Attend On Site |
| utility | Utility Coordination — New Service / Service Upgrade, Labor Only (2 hrs) |
| surge option | Whole-House Surge Protector — Type 2, 2-Pole, Panel Mount, Generic |

## Script vs. app: decisions for Kevin
1. **The main assembly already includes the s6 and s7 items.** Its parts list ends with
   "Surge Protection Device — … Whole House, Panel Mount" and
   "Labor — Permit, Inspection + Utility Disconnect/Reconnect Coordination".
   Adding permit/inspection/utility (s6) and a surge option (s7) on top would double-charge. Options:
   - (a) Change s6/s7 narration to *point them out* inside the assembly ("BidPak already has them in there"); surge stays in the base.
   - (b) Use a leaner assembly (e.g. "Service Replacement — 200A, Overhead"; still to check its parts) and add the items as the script says.
   - (c) Kevin makes a demo copy of the assembly without those two lines ("Duplicate & Create Assembly").
2. **s4 "bump up the cable length" / "swap in new breakers":** assembly quantities can't be edited in the project. What works on camera: add the extra cable as a component and type the count (price updates right away). The assembly already includes new breakers (8×15A, 8×20A, 2-pole 30/20/50A), so "swap in new ones" is already covered; we could add a couple of AFCI/GFCI breakers as components instead.
3. **Cable naming:** the assembly uses triplex (service-drop style), while s3 says "service entrance cable".
4. **Customer and address for the video:** need a clean customer name (e.g. "Smith Residence") and a street address picked from the Google autocomplete.

## Cleanup steps (for `cleanup:` in episode.yaml)
Details tab → button **"Delete Project"** → dialog button **"OK"**; then `/customer` → link "<customer name>" → button **"Delete Customer"** → **"OK"**. Both tested.
