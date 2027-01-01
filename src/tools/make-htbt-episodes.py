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
CLICKS: dict = {}   # "EP03-ev-charger": {"s2": [...actions]} once mapped on web.bidpak.com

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


def setup(ptype, customer):
    # Off camera: page size 110% and the plain New Project screens (same as EP02). Filming starts on Project Info.
    return [{"goto": "/new/project"},
            {"click": {"role": "button", "name": "Make The Page Smaller"}},
            {"click": {"role": "button", "name": ptype}},
            {"click": {"role": "link", "name": "New Customer"}},
            {"click": {"role": "link", "name": "Individual"}},
            {"fill": {"role": "textbox", "name": "Name", "value": customer}},
            {"click": {"role": "button", "name": "Submit right"}},
            {"hover": {"text": "Billing Address", "exact": False}},
            {"click": {"role": "button", "name": "Skip right"}},
            {"hover": {"role": "heading", "name": "Choose from a template?"}},
            {"click": {"role": "button", "name": "Skip right"}},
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
        s["actions"] = clicks.get(s["id"], [])
    doc = {"id": eid, "title": f"How To Bid That? {short}", "short_title": short, **COMMON,
           "project_type": ptype,
           "setup": setup(ptype, customer), "cleanup": cleanup(customer, project), "segments": segs}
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
