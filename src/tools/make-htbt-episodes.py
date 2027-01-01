#!/usr/bin/env python3
"""Make episode.yaml (+ estimated timing.json) for How To Bid That? EP03-EP08 from the approved script,
docs/scripts/HTBT-EP03-EP08.md. Click paths live in CLICKS below and are filled in once the catalog is checked.
Re-running rewrites episode.yaml; it only writes timing.json if none exists (so a real timing is never lost)."""
import json, re, pathlib, yaml

ROOT = pathlib.Path(__file__).resolve().parents[2]
WPS, GAP = 2.3, 0.5   # words per second at voice speed 0.9 (estimate); pause between segments

EPISODES = {   # number: (folder id, short title, project type, invented customer, project name)
    3: ("EP03-ev-charger", "Level 2 EV Charger", "Residential", "Cedar Ridge Residence", "Cedar Ridge EV Charger"),
    4: ("EP04-generator-interlock", "Generator Interlock Kit", "Residential", "Birch Hollow Residence", "Birch Hollow Generator Interlock"),
    5: ("EP05-hot-tub", "Hot Tub Hookup", "Residential", "Aspen Court Residence", "Aspen Court Hot Tub"),
    6: ("EP06-basement-finish", "Basement Finish", "Residential", "Willow Park Residence", "Willow Park Basement"),
    7: ("EP07-shop-subpanel", "Detached Shop Subpanel", "Residential", "Alder Creek Residence", "Alder Creek Shop Subpanel"),
    8: ("EP08-recessed-lighting", "Recessed Lighting Retrofit", "Residential", "Spruce Hill Residence", "Spruce Hill Living Room Lights"),
}
# ---- click helpers (same patterns as EP02, mapped on web.bidpak.com) ----
PKG = {"x": 150, "y": 170, "w": 760, "h": 630}        # vertical-cut focus on the take-off packages
TOT = {"x": 1130, "y": 200, "w": 730, "h": 600}        # focus on the totals / counts
DLG = {"x": 476, "y": 16, "w": 968, "h": 800}          # catalog pop-up
PROP = {"x": 522, "y": 200, "w": 946, "h": 790}        # proposal
rowq = lambda name: {"role": "row", "name": name, "exact": False}

def intro(project):
    return [{"highlight": {"role": "textbox", "name": "Project Name", "ms": 1500}}, {"wait": 1.5},
            {"fill": {"role": "textbox", "name": "Project Name", "value": project}}, {"wait": 2},
            {"click": {"role": "button", "name": "Submit"}},
            {"goto": "/project/{project}/design?tab=2"}, {"zoom": {"x": 0, "y": 0, "w": 1920, "h": 1080}}]

def wp(name):
    return [{"click": {"role": "button", "name": "Add Work Package"}}, {"zoom": {"x": 476, "y": 10, "w": 968, "h": 400}},
            {"fill": {"role": "textbox", "name": "Work Package", "exact": False, "value": name}},
            {"click": {"role": "button", "name": "Submit", "within": {"role": "dialog"}}}, {"zoom": PKG},
            {"wait": 2}]   # its pop-up has to be gone, or the next search types into it

def count(row, n):
    return [{"zoom": TOT}, {"fill": {"role": "spinbutton", "within": rowq(row), "value": str(n)}}, {"press": "Tab"}]

def asm(search, row, n=None, pkg=0):
    # Catalog pop-up search; one-word-ish searches dodge the catalog's broken-symbol search error (see STATUS.md).
    a = [{"click": {"role": "button", "name": "Add Assembly", "nth": pkg,
                    "until": {"text": "My Assemblies"}, "wait": 5}},   # the catalog can take seconds to open, or drop the click
         {"zoom": DLG},
         {"fill": {"role": "textbox", "within": {"role": "dialog"}, "value": search, "timeout": 20}}, {"press": "Enter"},
         {"click": {"role": "button", "name": "plus Add", "within": rowq(row), "timeout": 15}}, {"zoom": PKG},
         {"wait": 2.5}]   # the new row lands and the buttons below it move down
    return a + (count(row, n) if n else [])

def comp(search, row, n):
    return [{"click": {"role": "button", "name": "Add Component", "nth": 0,
                       "until": {"text": "Wire, Cable & Cord"}, "wait": 5}}, {"zoom": DLG},
            {"fill": {"role": "textbox", "within": {"role": "dialog"}, "value": search, "timeout": 20}}, {"press": "Enter"},
            {"click": {"role": "button", "name": "plus Add", "within": rowq(row), "timeout": 15}}, {"wait": 2.5}] + count(row, n)

def totals():
    return [{"highlight": {"css": "[class*=ProposalTotals]", "ms": 1000}}]

def option_on_proposal(pkg):
    # Mark the option package Optional, open the proposal in customer view (as EP02).
    return [{"wait": 1.5}, {"click": {"role": "switch", "name": "Optional",
                                       "within": {"role": "button", "name": pkg, "exact": False}}},
            {"wait": 2.5},   # let the switch save
            {"goto": "/project/{project}/proposal/1?type=Proposal"}, {"zoom": PROP}, {"wait": 2},
            {"click": {"role": "switch", "name": "Customer View", "exact": False}},
            {"scroll_to": {"role": "heading", "name": "Optional — Work Packages"}}]

def homeowner_adds():
    return [{"click": {"role": "button", "name": "plus", "nth": 0}},
            {"highlight": {"text": "Grand Total", "exact": False, "ms": 1800}},
            {"scroll_to": {"text": "Grand Total", "exact": False}},
            {"hover": {"text": "Sign here using your finger or mouse"}}]   # nothing is signed or submitted


CLICKS = {
    "EP03-ev-charger": {
        "s1": intro("Cedar Ridge EV Charger"),
        "s2": [{"wait": 0.5}] + wp("EV Charger")
              + asm("Hardwired", "EV Charger — Hardwired, 60A, 6 AWG THHN, 3/4 Inch EMT, 50 Ft"),
        "s3": asm("Load Calculation", "Load Calculation — Single-Family")
              + asm("Load Management", "EV Charger Load Management — RVE 200A EVEMS"),
        "s4": comp("EMT Conduit", "EMT Conduit — 3/4 Inch, Per Ft", 25)
              + comp("THHN 6 AWG", "Wire, THHN — 6 AWG CU, Stranded, Black, Per Ft", 50),
        "s5": totals() + wp("Second EV Charger"),
        "s6": asm("EV Capable", "EV Capable — Future EV Readiness", pkg=1) + option_on_proposal("Second EV Charger"),
        "s7": homeowner_adds(),
    },
    "EP04-generator-interlock": {
        "s1": [{"highlight": {"role": "combobox", "ms": 1500}}, {"wait": 1}],
        "s2": [{"fill": {"role": "combobox", "value": "Eaton BR"}}, {"wait": 1.5},
               {"click": {"text": "Generator Interlock Kit (Eaton BR)", "exact": False, "timeout": 15}}, {"wait": 1},
               {"click": {"role": "button", "name": "Submit right"}},
               {"hover": {"role": "textbox", "name": "Project Name", "timeout": 15}},
               {"fill": {"role": "textbox", "name": "* City", "value": "Snoqualmie"}},
               {"fill": {"role": "textbox", "name": "* State", "value": "WA"}},
               {"fill": {"role": "textbox", "name": "* Zip", "value": "98065"}},
               {"fill": {"role": "textbox", "name": "Project Name", "value": "Birch Hollow Generator Interlock"}}, {"wait": 1},
               {"click": {"role": "button", "name": "Submit"}},
               {"goto": "/project/{project}/design?tab=2"}, {"zoom": PKG}, {"wait": 3}]
              + count("Generator Interlock Kit — Eaton, BR, 150-200A", 1)
              + count("Eaton Breaker — BR, 50A, 2-Pole", 1),
        "s3": count("Generator Power Inlet — Generac, 50A", 1)
              + comp("NMB 6 AWG", "NMB — 6 AWG CU, 3 Conductor, Stranded, Per Ft", 30),
        "s4": count("Eaton Breaker — BD, 20/20A", 2)      # tandems free up the top spaces
              + asm("Labor", "Labor — General", 2),                   # no "relocate circuits" item: 2 hours of general labor
        "s5": totals() + wp("Surge Protection"),
        "s6": asm("Surge Protection Device", "Surge Protection Device — Eaton, BR, 2-Pole", pkg=1)
              + option_on_proposal("Surge Protection"),
        "s7": homeowner_adds(),
    },
}
CLICKS["EP05-hot-tub"] = {
    "s1": intro("Aspen Court Hot Tub"),
    "s2": [{"wait": 0.5}] + wp("Hot Tub") + asm("Hot Tub", "Hot Tub Circuit — 50A, NMB, 25 Ft"),   # panel to the outside wall
    "s3": asm("Disconnect", "A/C Disconnect — 50A, Non-Fused, w/GFCI"),   # the catalog's 50A GFCI disconnect
    "s4": asm("Trenching", "Machine Trenching — 6x18 Inch, Per Linear Ft", 40)
          + comp("PVC Conduit", "PVC Conduit — 1 Inch, Schedule 40, Per Ft", 40)
          + comp("THHN 6 AWG", "Wire, THHN — 6 AWG CU, Stranded, Black, Per Ft", 120),
    "s5": totals() + wp("Path Lighting"),
    "s6": asm("Exterior GFCI", "Exterior GFCI Outlet — 20A, 120V, TR/WR, NMB, New Construction")
          + asm("Bollard", "Bollard Light — UF Cable, 35 Ft, Concrete Base", pkg=1)
          + count("Bollard Light — UF Cable, w/ Concrete Base", 3)   # the project shows a shorter name
          + option_on_proposal("Path Lighting"),
    "s7": homeowner_adds(),
}
TEMPLATE_EPS = {"EP04-generator-interlock"}
FOCUS = {"s1": {"x": 600, "y": 70, "w": 780, "h": 650}, "s2": PKG, "s3": PKG, "s4": PKG, "s5": TOT, "s6": PKG, "s7": PROP}

COMMON = {"series": "How To Bid That?", "outro_series": True,
          "avatar_look_id": "c2c4967829c948548fe8e0de421ef08a",   # grey cap
          "face_zoom": 0.83, "face_y": 0.42,
          "voice_id": "3a92fcc3e11a4e759eed06eb80ebb4df", "voice_speed": 0.9}


def scripts():
    text = (ROOT / "docs/scripts/HTBT-EP03-EP08.md").read_text()
    out = {}
    for block in re.split(r"^## EP0", text, flags=re.M)[1:]:
        n = int(block[0])
        segs = re.findall(r"^\*\*(s\d+)\.\*\* (.+)$", block, flags=re.M)
        out[n] = [{"id": sid, "narration": line.strip()} for sid, line in segs]
    return out


def setup(ptype, customer, template=False):
    # Off camera: page size 110% and the plain New Project screens (same as EP02). Filming starts on Project Info,
    # or, for a template episode, on the "Choose from a template?" screen (s1 then picks it and fills the rest).
    a = [{"goto": "/new/project"},
            {"click": {"role": "button", "name": "Make The Page Smaller"}},
            {"click": {"role": "button", "name": ptype}},
            {"click": {"role": "link", "name": "New Customer"}},
            {"click": {"role": "link", "name": "Individual"}},
            {"fill": {"role": "textbox", "name": "Name", "value": customer}},
            {"click": {"role": "button", "name": "Submit right"}},
            {"hover": {"text": "Billing Address", "exact": False}},
            {"click": {"role": "button", "name": "Skip right"}},
            {"hover": {"role": "heading", "name": "Choose from a template?"}}]
    if template:
        return a
    return a + [{"click": {"role": "button", "name": "Skip right"}},
            {"hover": {"role": "textbox", "name": "Project Name"}},
            {"fill": {"role": "textbox", "name": "* City", "value": "Snoqualmie"}},
            {"fill": {"role": "textbox", "name": "* State", "value": "WA"}},
            {"fill": {"role": "textbox", "name": "* Zip", "value": "98065"}}]


def cleanup(customer, project):
    # Not filmed: delete only this demo project and its invented customer.
    return [{"goto": "/project"},
            {"click": {"role": "link", "name": "P-", "exact": False, "within": {"role": "row", "name": project, "exact": False}, "timeout": 15}},
            {"click": {"role": "button", "name": "delete Delete Project"}},
            {"click": {"role": "button", "name": "OK"}},
            {"hover": {"role": "heading", "name": "Projects"}},
            {"goto": "/customer"},
            {"click": {"role": "link", "name": customer, "timeout": 15}},
            {"click": {"role": "button", "name": "delete Delete Customer"}},
            {"click": {"role": "button", "name": "OK"}},
            {"hover": {"role": "heading", "name": "Customers"}}]


def timing(segs):
    t, out = 0.0, []
    for s in segs:
        d = len(s["narration"].split()) / WPS
        out.append({"segment": s["id"], "start": round(t, 2), "end": round(t + d, 2)})
        t += d + GAP
    return out


for n, segs in scripts().items():
    eid, short, ptype, customer, project = EPISODES[n]
    clicks = CLICKS.get(eid, {})
    for s in segs:
        s["focus"] = FOCUS[s["id"]]
        if s["id"] in ("s5", "s6", "s7"):
            s["bubble"] = "right"
        s["actions"] = clicks.get(s["id"], [])
    doc = {"id": eid, "title": f"How To Bid That? {short}", "short_title": short, **COMMON,
           "project_type": ptype,
           "protect": [{"x": 1530, "y": 212, "w": 320, "h": 58}],   # take-off totals at page size 110% (as EP02)
           "setup": setup(ptype, customer, eid in TEMPLATE_EPS), "cleanup": cleanup(customer, project), "segments": segs}
    d = ROOT / "episodes" / eid
    d.mkdir(parents=True, exist_ok=True)
    head = ("# Made by src/tools/make-htbt-episodes.py from the approved script (docs/scripts/HTBT-EP03-EP08.md; Kevin approved Jan 1, 2027).\n"
            "# Record on web.bidpak.com. Invented customer and project; cleanup deletes both. Nothing is signed or submitted.\n"
            "# No HeyGen render yet (credits reset Jan 9): timing.json is an ESTIMATE until avatar.mp4 exists.\n")
    (d / "episode.yaml").write_text(head + yaml.safe_dump(doc, sort_keys=False, allow_unicode=True, width=110))
    if not (d / "timing.json").exists():
        (d / "timing.json").write_text(json.dumps(timing(segs), indent=1))
    words = sum(len(s["narration"].split()) for s in segs)
    print(f"{eid}: {len(segs)} segments, {words} words, about {timing(segs)[-1]['end'] / 60:.1f} min of voice")
