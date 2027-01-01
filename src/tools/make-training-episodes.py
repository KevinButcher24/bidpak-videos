# Builds episodes/TRAINING-1-service-call and TRAINING-2-enhancement-project (episode.yaml + an
# estimated timing.json) from the approved script, docs/scripts/TRAINING-service-call-and-enhancements.md.
# The estimated timing lets the screens be recorded before the avatar is rendered; once avatar.mp4 is in,
# `npm run timing` replaces it with the real timing and the screens are recorded again to match.
#   python3 src/tools/make-training-episodes.py
import json, re, pathlib, yaml

ROOT = pathlib.Path(__file__).resolve().parents[2]
SCRIPT = (ROOT / "docs/scripts/TRAINING-service-call-and-enhancements.md").read_text()
WPS = 2.3          # words per second at voice speed 0.9 (estimate)
GAP = 0.5          # pause between segments

def scenes(video_heading):
    part = SCRIPT.split(video_heading, 1)[1].split("\n## ", 1)[0]
    out = {}
    for m in re.finditer(r"^### (\d+)\. .*?$(.*?)(?=^### |\Z)", part, re.S | re.M):
        paras = [re.sub(r"\*\*(.+?)\*\*", r"\1", l[2:].strip()) for l in m.group(2).splitlines() if l.startswith("> ")]
        paras = [re.sub(r"(^|\s)[★⚙$] ", r"\1", p).strip() for p in paras]
        out[int(m.group(1))] = paras
    return out

def row(name):   return {"role": "row", "name": name, "exact": False}
def plus(asm):   return {"click": {"role": "button", "name": "plus", "within": row(asm)}}
def option(pkg): return {"click": {"role": "checkbox", "name": "Option", "within": row(f"right {pkg}")}}
def count(asm, n): return {"fill": {"role": "spinbutton", "within": row(asm), "value": str(n)}}
def pkg_header(pkg, ms=1600): return {"highlight": {"role": "button", "name": f"right {pkg}", "exact": False, "ms": ms}}

def new_project(kind, template, search, name):
    return [
        {"goto": "/project"},
        {"click": {"role": "link", "name": "New Project"}},
        {"click": {"role": "button", "name": kind}},
        {"click": {"role": "link", "name": "Existing Customer"}},
        {"fill": {"css": "main input[type=text], main input:not([type])", "value": "Kevin Butcher"}},
        {"click": {"role": "link", "name": "Kevin Butcher"}},
        {"fill": {"role": "combobox", "value": search}},
        {"click": {"css": f".ant-select-item-option[title='{template}']"}},
        {"click": {"role": "button", "name": "Submit right"}},
        {"fill": {"role": "textbox", "name": "Project Name", "value": name}},
        {"click": {"role": "button", "name": "Submit"}},
        {"wait": 1.5},
        {"click": {"role": "link", "name": "Design"}},
        {"click": {"role": "tab", "name": "Take-off"}},
    ]

def open_proposal():
    return [{"click": {"role": "link", "name": "Proposal"}}, {"click": {"role": "button", "name": "edit"}}, {"wait": 1.5}]

def payment_terms(snippet):
    return [
        {"scroll_to": {"role": "heading", "name": "Payment Terms"}},
        {"click": {"role": "button", "name": "file-text Insert snippet", "nth": 1}},
        {"click": {"text": snippet, "within": {"role": "tooltip"}}},
        {"highlight": {"role": "textbox", "name": "Enter payment terms…", "ms": 2200}},
    ]

# Dates are worked out when this runs (Pacific time): re-run it on the day you record.
import datetime, zoneinfo
TODAY = datetime.datetime.now(zoneinfo.ZoneInfo("America/Los_Angeles")).date()
NEXT_THU = TODAY + datetime.timedelta(days=(3 - TODAY.weekday()) % 7 or 7)

def approve():
    return [{"scroll_to": {"role": "heading", "name": "Authorization & Signature"}},
            {"click": {"role": "button", "name": "Type name"}},
            {"fill": {"role": "textbox", "name": "Full name", "value": "Kevin Butcher"}},
            {"click": {"role": "button", "name": "Approve Proposal"}},
            {"wait": 2},
            {"click": {"role": "button", "name": "Skip"}},
            {"wait": 1},
            {"click": {"role": "button", "name": "arrow-left Return to Project"}}]

def invoice(percent, kind):
    acts = [{"click": {"role": "link", "name": "Invoice"}},
            {"click": {"role": "link", "name": "Create"}},
            {"wait": 2}]
    if percent != 100:
        acts += [{"fill": {"role": "spinbutton", "name": "Invoice Percentage", "value": str(percent)}}]
    acts += [{"click": {"role": "textbox", "name": "Due Date *"}},
             {"fill": {"role": "textbox", "name": "Due Date *", "value": TODAY.isoformat()}},
             {"press": "Enter"}]
    if kind != "Deposit":
        acts += [{"click": {"css": ".ant-select-selector", "nth": 1}},
                 {"click": {"css": f".ant-select-dropdown .ant-select-item-option[title={kind}]"}}]
    acts += [{"click": {"role": "button", "name": "Update Preview"}}, {"wait": 2},
             {"click": {"role": "button", "name": "Submit Invoice"}},
             {"click": {"role": "button", "name": "OK"}},
             {"wait": 2},
             {"highlight": {"role": "cell", "name": "Submitted", "ms": 2000}}]
    return acts

def schedule_visit(day, scope):
    return [{"click": {"role": "link", "name": "Schedule"}},
            {"wait": 2},
            {"fill": {"css": "[role=dialog] input[type=date]", "value": day.isoformat(), "instant": True}},
            {"wait": 1},
            {"click": {"role": "tab", "nth": 0, "within": {"role": "tablist", "name": "Smart scheduling"}}},   # Smart Schedule's first plan (no crew conflicts)
            {"highlight": {"role": "tablist", "name": "Smart scheduling", "ms": 1500}},
            {"fill": {"role": "textbox", "name": "What the crew is there to do — shows on the job card and the work order", "value": scope, "instant": True}},
            {"click": {"role": "checkbox", "name": "Tell the Customer (Kevin Butcher) — email with a confirm link"}},
            {"click": {"role": "button", "name": "Schedule & Notify"}},
            {"wait": 2}]

# ---------------- Video 1 ----------------
v1 = scenes("## VIDEO 1")
V1_ACTIONS = {
    "s04a": [{"goto": "/assembly"}, {"click": {"text": "Receptacles"}},
             {"highlight": {"role": "row", "name": "Smart Symbol Name Labor Materials Cost", "ms": 2500}}],
    "s04b": [{"click": {"text": "Bathroom Outlet — 20A, 120V, TR, NMB, Duplex"}},
             {"highlight": {"role": "row", "name": "Material : $33.79 Time : 56.10 minutes", "ms": 2000}},
             {"highlight": {"role": "row", "name": "Labor : $102.85", "ms": 1500}},
             {"highlight": {"role": "row", "name": "Component Name Quantity", "ms": 1500}}],
    "s04c": [{"goto": "/settings/labor-calculator"}, {"click": {"role": "button", "name": "5 Labor Rates By Type"}},
             {"highlight": {"text": "Burdened Labor Rate By Project Type", "exact": False, "ms": 3000}}],
    "s04d": [{"goto": "/assembly"}, {"click": {"text": "Receptacles"}},
             {"click": {"text": "Bathroom Outlet — 20A, 120V, TR, NMB, Duplex"}},
             {"highlight": {"role": "cell", "name": "Material : $33.79", "ms": 2500}},
             {"click": {"role": "button", "name": "Close"}}],
    "s07": new_project("Service", "Residential Service Request", "Service Req", "Kitchen Outlet Service Call"),
    "s08": [pkg_header("Troubleshoot & Diagnostics", 2500), pkg_header("Correction", 2500),
            {"scroll_to": {"role": "button", "name": "right Protection Option", "exact": False}}, pkg_header("Protection Option", 2500),
            {"scroll_to": {"role": "button", "name": "right Modernization Option", "exact": False}}, pkg_header("Modernization Option", 2500)],
    "s09": [{"scroll_to": row("Standard Service Call Minimum")}, plus("Standard Service Call Minimum"),
            {"scroll_to": row("Replace Outlet — 15A, 120V, TR, GFCI")}, plus("Replace Outlet — 15A, 120V, TR, GFCI"),
            {"scroll_to": row("Install Whole-Home Surge Protector (Panel Mounted)")}, option("Protection Option"),
            plus("Install Whole-Home Surge Protector (Panel Mounted)"),
            {"scroll_to": row("Replace Outlet — 15A, 120V, TR, USB-C")}, option("Modernization Option"),
            plus("Replace Outlet — 15A, 120V, TR, USB-C"), plus("Replace Outlet — 15A, 120V, TR, USB-C"),
            {"scroll_to": {"text": "Sales Price", "exact": False}},
            {"highlight": {"text": "Sales Price", "exact": False, "ms": 2000}}],
    # Scene 10 (O-R-S talk) shows the options on the proposal; scene 11 approves and invoices.
    "s10": open_proposal() + [{"scroll_to": {"role": "heading", "name": "Optional — Work Packages"}},
                              {"highlight": {"role": "heading", "name": "Optional — Work Packages", "ms": 2000}},
                              {"click": {"role": "button", "name": "plus", "nth": 0}}, {"wait": 0.6},
                              {"click": {"role": "button", "name": "plus", "nth": 0}}, {"wait": 0.6},
                              {"scroll_to": {"text": "Grand Total", "exact": False}}]
           + payment_terms("Service Call"),
    "s11": approve() + invoice(100, "Final"),
}

def build(scn, split, actions):
    segs = []
    for n, paras in sorted(scn.items()):
        if n in split:
            for i, p in enumerate(paras):
                sid = f"s{n:02d}{'abcdefg'[i]}"
                segs.append({"id": sid, "narration": p, "actions": actions.get(sid, [])})
        else:
            sid = f"s{n:02d}"
            segs.append({"id": sid, "narration": " ".join(scn[n]), "actions": actions.get(sid, [])})
    return segs

def with_cutaway(segs, sid, file):
    # Over-the-shoulder iPad shot (made with src/compositor/screen_replace.py) over the end of the segment.
    for sg in segs:
        if sg["id"] == sid:
            sg["cutaway"] = {"file": file, "align": "end"}
    return segs

def with_graphics(segs, graphics):
    # Branded full-screen graphics for talking scenes with nothing new on screen; items appear on their cue words.
    for sg in segs:
        if sg["id"] in graphics:
            sg["graphic"] = graphics[sg["id"]]
            sg["focus"] = {"x": 90, "y": 60, "w": 1500, "h": 880}   # vertical cut: zoom onto the graphic's text
            sg["bubble"] = "right"   # the graphic keeps the bottom-right corner clear for it
    return segs

def g(title, items, layout="list", kicker=None):
    d = {"layout": layout, "title": title, "items": [dict(zip(("text", "sub", "cue"), it)) for it in items]}
    for it in d["items"]:
        for k in [k for k, v in it.items() if v is None]: del it[k]
    if kicker: d["kicker"] = kicker
    return d

def timing(segs):
    t, out = 0.0, []
    for s in segs:
        d = len(s["narration"].split()) / WPS
        out.append({"segment": s["id"], "start": round(t, 2), "end": round(t + d, 2)})
        t += d + GAP
    return out

COMMON = {"avatar_look_id": "c2c4967829c948548fe8e0de421ef08a",   # grey cap (Kevin's pick for the training videos, Dec 11)
          "face_zoom": 0.83, "face_y": 0.42,   # shirt runs to the rim (0.70 showed the frame edge at the shoulders)
          "voice_id": "3a92fcc3e11a4e759eed06eb80ebb4df", "voice_speed": 0.9, "series": "BidPak Training"}
HEYGEN = {"TRAINING-1-service-call": "b920f53212e96529fd816b74413b560e",
          "TRAINING-2-enhancement-project": "a0472e39d1f809378ca1ab8013460cab"}

def write(eid, head, meta, segs):
    d = ROOT / "episodes" / eid; d.mkdir(parents=True, exist_ok=True)
    doc = {"id": eid, **meta, **COMMON, "heygen_video_id": HEYGEN[eid], "setup": [{"goto": "/"}], "segments": segs}
    body = yaml.safe_dump(doc, sort_keys=False, allow_unicode=True, width=110)
    (d / "episode.yaml").write_text(head + body)
    (d / "timing.json").write_text(json.dumps(timing(segs), indent=1))
    print(eid, len(segs), "segments, about", round(timing(segs)[-1]["end"] / 60, 1), "min")

HEAD = ("# Made by src/tools/make-training-episodes.py from the approved script (docs/scripts/TRAINING-service-call-and-enhancements.md).\n"
        "# Record on web.bidpak.com (BIDPAK_URL=https://web.bidpak.com). Each run creates a new demo project for customer Kevin Butcher.\n"
        "# timing.json is an ESTIMATE until avatar.mp4 is rendered; then run `npm run timing` and record again.\n")

write("TRAINING-1-service-call", HEAD + "# Scene 11 approves the proposal and submits the invoice (demo account: Kevin's OK, Dec 11). Mark As Paid stays disabled after submitting, so payment isn't shown.\n",
      {"title": "The Service Call With Optional Upgrades", "short_title": "Service Call With Upgrades", "project_type": "Service"},
      build(v1, {4}, V1_ACTIONS))

# ---------------- Video 2 ----------------
v2 = scenes("## VIDEO 2")
PKGS = [("Panel & Service Equipment", "Panel Replacement — 200A Main Breaker, 42 Space", 1),
        ("Wiring & Devices", "Replace Outlet — 15A, 120V, TR, Duplex", 45),
        ("Surge & Arc Protection", "Install Whole-Home Surge Protector (Panel Mounted)", 1),
        ("Life Safety Detection", "Replace Smoke/CO Detector — Hardwired, 10 Year Battery", 6),
        ("Portable & Manual Backup", "Generator Interlock Kit — Eaton, BR, 150-200A", 1)]
s06 = []
for pkg, asm, n in PKGS:
    s06 += [{"scroll_to": row(asm)}, plus(asm) if n == 1 else count(asm, n), option(pkg)]
s06 += [{"scroll_to": {"text": "Sales Price", "exact": False}}, {"highlight": {"text": "Sales Price", "exact": False, "ms": 2000}}]
V2_GRAPHICS = {
    "s01": g("The Two-Visit Service Call", [
        ("Visit 1: The Service Call", "Fix the problem · offer upgrades at a flat price · get paid", "In part one"),
        ("Visit 2: The Enhancement Project", "Everything else you noticed, booked for the next visit", "Now we'll take"),
        ("Priced from your built-in price book", "Your labor rates and live material prices, already in it", "And it's all priced"),
    ], kicker="Part 2 of 2"),
    "s02": g("The Pivot Line", [
        ("“I've got the immediate problem fixed.", None, "I've got the"),
        ("But the rest of your outlets are the original builder-grade devices, and that's why this one failed.", None, "But the rest"),
        ("I don't have time to replace all forty-five today, so I built you a project proposal.", None, "I don't have"),
        ("Let's look at the numbers and get you on the schedule for next Thursday.”", None, "Let's look"),
    ], layout="quote", kicker="Say this before you leave"),
    "s03": g("What to Suggest, by Age of Home", [
        ("Under 10 years", "Lifestyle: EV chargers, smart lighting", "Under ten"),
        ("10 to 30 years", "Reliability: worn outlets and switches", "Ten to thirty"),
        ("Over 30 years", "Safety: panels, flickering lights", "Over thirty"),
    ], layout="columns", kicker="Know the house"),
    "s05": g("Five Packages for This Home", [
        ("Panel & Service Equipment", "Replace the aging panel", "Panel and Service"),
        ("Wiring & Devices", "Replace the worn-out outlets", "Wiring and Devices"),
        ("Surge & Arc Protection", "Protect the home and everything plugged in", "Surge and Arc"),
        ("Life Safety Detection", "Smoke and CO alarms", "Life Safety"),
        ("Portable & Manual Backup", "Power when the grid goes down", "And Portable"),
    ], kicker="Every one is optional"),
    "s11": g("The Enhancement Project", [
        ("Turn what you saw into optional packages", None, "Turn what"),
        ("Let the homeowner choose", None, "let the homeowner"),
        ("Leave with the job approved", None, "leave with"),
        ("On the calendar", None, "on the calendar"),
        ("Deposit collected", None, "the deposit"),
    ], layout="checklist", kicker="Recap"),
}
V2_ACTIONS = {
    "s04": new_project("Residential", "Residential Enhancements", "Enh", "Whole-Home Enhancements"),
    "s06": s06,
    "s07": open_proposal() + [{"scroll_to": {"role": "heading", "name": "Optional — Work Packages"}},
                              {"highlight": {"role": "heading", "name": "Optional — Work Packages", "ms": 2500}}],
    "s08": [{"click": {"role": "button", "name": "plus", "nth": 0}}, {"wait": 0.6}] * 4
           + [{"scroll_to": {"text": "Grand Total", "exact": False}}, {"highlight": {"text": "Grand Total", "exact": False, "ms": 2000}}]
           + payment_terms("Residential | Project Billing"),
    # 9a ("they approve it, and you book the return visit") approves and opens the booking;
    # 9b ("The visit lands on the company calendar…") finishes it and sends the deposit invoice.
    "s09a": approve() + schedule_visit(NEXT_THU, "Whole-home enhancements: panel, outlets, surge protection, smoke/CO detectors")[:4],
    "s09b": schedule_visit(NEXT_THU, "Whole-home enhancements: panel, outlets, surge protection, smoke/CO detectors")[4:]
            + [{"goto": "/project"}, {"click": {"role": "link", "name": "P-26-", "exact": False}}]   # newest project is listed first
            + invoice(33.3, "Deposit"),
    # Scene 10 ("one app, not five") tours the rest of the business pages.
    "s10": [{"goto": "/work-orders"}, {"wait": 2}, {"goto": "/purchase-orders"}, {"wait": 2},
            {"goto": "/time-cards"}, {"wait": 2}, {"goto": "/invoices"}, {"wait": 2}, {"goto": "/dashboard/field"}],
}
write("TRAINING-2-enhancement-project", HEAD + "# Scene 9 approves, books the return visit next Thursday (crew = Smart Schedule's first plan, customer email unticked) and submits the 33.3% deposit invoice (demo account: Kevin's OK, Dec 11).\n",
      {"title": "The Enhancement Project: Schedule the Next Visit", "short_title": "The Enhancement Project", "project_type": "Residential"},
      with_graphics(with_cutaway(build(v2, {9}, V2_ACTIONS), "s07", "ots-options-kitchen.mp4"), V2_GRAPHICS))
