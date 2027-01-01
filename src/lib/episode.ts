import fs from "node:fs";
import path from "node:path";
import YAML from "yaml";

export interface Rect { x: number; y: number; w: number; h: number }
export type Action = Record<string, any>;

export interface Segment {
  id: string;
  narration: string;
  actions?: Action[];
  focus?: Rect;
  bubble?: "left" | "right"; // landscape override; default auto
  protect?: Rect[];          // extra areas the bubble must not cover in this segment
  cutaway?: { file: string; align?: "start" | "end" };  // a clip (path in the episode folder) shown instead of the screen
                                                         // at the start or end of this segment, e.g. an over-the-shoulder shot
  graphic?: Graphic;         // a branded full-screen graphic shown instead of the screen for the whole segment
}

/** Full-screen graphic for a talking segment. Each item appears when its cue words are spoken. */
export interface Graphic {
  layout?: "list" | "columns" | "quote" | "checklist";
  kicker?: string;           // small line above the title
  title: string;
  items: { text: string; sub?: string; cue?: string }[];  // cue: words from the narration (default: on at the start)
}

export interface Episode {
  id: string;
  series?: string;          // series name on the title cards (default "How To Bid That?")
  face_zoom?: number;       // bubble framing: 1 = auto crop, 0.8 = zoom out 20% (shows more shoulders)
  face_y?: number;          // with face_zoom < 1: face centre height in the bubble (0 top, 1 bottom), e.g. 0.36 to fit a cap
  title: string;
  short_title: string;
  avatar_look_id?: string;
  voice_id?: string;
  voice_speed?: number;      // HeyGen voice speed; standard is 0.9
  heygen_video_id?: string;  // the HeyGen render avatar.mp4 came from
  project_type?: string;
  cta?: string;
  outro_series?: boolean;    // also show the series name on the outro card
  caption_rewrites?: Record<string, string>;
  highlight_words?: string[];
  protect?: Rect[];          // areas the bubble must never cover (e.g. BidPak totals panel)
  segments: Segment[];
  setup?: Action[];          // run before filming starts (not filmed): e.g. the plain screens of New Project
  cleanup?: Action[];        // run after recording (not filmed): delete/archive the demo project
}

export interface Paths {
  root: string; dir: string; work: string; out: string;
  yaml: string; avatar: string; srt: string; screen: string; actionsLog: string;
  timing: string; words: string; screenTiming: string; epNum: string;
}

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");

export function paths(id: string): Paths {
  const dir = path.join(ROOT, "episodes", id);
  const out = path.join(ROOT, "output", id);
  const work = path.join(dir, "work");
  fs.mkdirSync(work, { recursive: true });
  fs.mkdirSync(out, { recursive: true });
  const epNum = (id.match(/^(EP\d+)/i)?.[1] ?? id.split("-")[0]).toUpperCase();
  return {
    root: ROOT, dir, work, out, epNum,
    yaml: path.join(dir, "episode.yaml"),
    avatar: path.join(dir, "avatar.mp4"),
    srt: path.join(dir, "avatar.srt"),
    screen: path.join(dir, "screen.mp4"),
    actionsLog: path.join(dir, "actions.log"),
    timing: path.join(dir, "timing.json"),
    words: path.join(work, "words.json"),
    screenTiming: path.join(dir, "screen-timing.json"),
  };
}

export function loadEpisode(id: string): { ep: Episode; p: Paths } {
  const p = paths(id);
  if (!fs.existsSync(p.yaml)) throw new Error(`No episode.yaml found in episodes/${id}`);
  const ep = YAML.parse(fs.readFileSync(p.yaml, "utf8")) as Episode;
  if (!ep.segments?.length) throw new Error(`episode.yaml for ${id} has no segments`);
  const ids = new Set<string>();
  for (const s of ep.segments) {
    if (!s.id || !s.narration) throw new Error(`Every segment needs an id and narration (problem near "${s.id ?? "?"}")`);
    if (ids.has(s.id)) throw new Error(`Segment id "${s.id}" is used twice`);
    ids.add(s.id);
  }
  return { ep, p };
}

export function readJson<T>(f: string): T { return JSON.parse(fs.readFileSync(f, "utf8")); }
export function writeJson(f: string, v: unknown) { fs.writeFileSync(f, JSON.stringify(v, null, 2)); }
