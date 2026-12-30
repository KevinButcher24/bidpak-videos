// Short vertical cut ("hot tub" style): Kevin full frame, cards sliding in at the top, word-by-word captions,
// light music, end card. Built only from existing recordings listed in episodes/<id>/short.yaml.
//   npm run short -- <episode-id>      -> output/<id>/<EPxx>_short_9x16.mp4 + .srt + qa-report.md
import fs from "node:fs";
import path from "node:path";
import YAML from "yaml";
import { ROOT, readJson, writeJson } from "../lib/episode.js";
import { BRAND, brandText } from "../lib/brand.js";
import { duration, ffmpeg, python, run } from "../lib/proc.js";
import { esc, imgData, renderPngs, RenderJob } from "../lib/render.js";
import { align, TimedWord } from "../timing/align.js";
import { writeSrt } from "../timing/srt.js";
import { qaShort } from "../qa/qa-short.js";

export const W = 1080, H = 1920, FPS = 30;
const CARD = { x: 60, y: 116, w: 960, head: 96, slide: 0.3 };
const CAP_Y = 1555;

export interface ShortClip { id: string; src: string; in: number; out: number; say?: string; mute?: boolean; speed?: number; zoom?: number }
export interface ShortCard {
  from: string; to: string;                       // "clipId+seconds" (or "clipId" for its start)
  title?: string[];                               // two-line title card (second line yellow)
  head?: string; tag?: string;                    // header bar: white left, yellow right
  items?: { text: string; at: string }[];         // checklist, ticked at the given time
  screen?: { start: number; rect: { x: number; y: number; w: number; h: number }; speed?: number }[];  // BidPak screen, one after another
  screen_len?: number[];                          // seconds each screen stays (the last one fills the rest)
}
export interface ShortSpec {
  id: string; title: string; shift: number;
  sources: Record<string, { file: string; heygen_video_id?: string; note?: string }>;
  screen_file?: string; music_file?: string; music_db?: number;
  highlight_words?: string[];
  clips: ShortClip[]; cards: ShortCard[];
  end: { seconds: number; line: string; url: string };
}

const f3 = (n: number) => n.toFixed(3);
const font = (w: number) => fs.readFileSync(path.join(ROOT, `node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-${w}-normal.woff2`)).toString("base64");
const css = () => `<style>${[600, 700, 800].map(w => `@font-face{font-family:BC;font-weight:${w};src:url(data:font/woff2;base64,${font(w)})}`).join("")}body{font-family:BC!important}</style>`;

export function loadShort(id: string) {
  const dir = path.join(ROOT, "episodes", id), work = path.join(dir, "work"), out = path.join(ROOT, "output", id);
  fs.mkdirSync(work, { recursive: true }); fs.mkdirSync(out, { recursive: true });
  const spec = YAML.parse(fs.readFileSync(path.join(dir, "short.yaml"), "utf8")) as ShortSpec;
  const ep = (id.match(/^EP\d+/i)?.[0] ?? id).toUpperCase();
  return { spec, dir, work, video: path.join(out, `${ep}_short_9x16.mp4`), srt: path.join(out, `${ep}_short.srt`), out };
}

function heard(file: string, work: string, name: string): TimedWord[] {
  const wf = path.join(work, `heard-${name}.json`);
  if (!fs.existsSync(wf) || fs.statSync(wf).mtimeMs < fs.statSync(file).mtimeMs) run(python(), ["src/timing/transcribe.py", file, wf]);
  return readJson<TimedWord[]>(wf);
}

const cardBox = (h: number, inner: string) => `${css()}<div style="width:${CARD.w + 60}px;height:${h + 60}px;padding:30px">
  <div style="width:${CARD.w}px;height:${h}px;border-radius:24px;overflow:hidden;border-top:10px solid ${BRAND.yellow};background:#fff;box-shadow:0 6px 22px rgba(0,0,0,.35)">${inner}</div></div>`;
const header = (c: ShortCard) => `<div style="height:${CARD.head - 10}px;background:${BRAND.navy};display:flex;justify-content:space-between;align-items:center;padding:0 34px;font-size:54px;font-weight:700;color:#fff"><span>${esc(brandText(c.head ?? ""))}</span><span style="color:${BRAND.yellow}">${esc(brandText(c.tag ?? ""))}</span></div>`;

function cardHtml(c: ShortCard, ticked: number): { html: string; h: number } {
  if (c.title) return { h: 270, html: cardBox(270, `<div style="height:260px;background:${BRAND.navy};display:flex;flex-direction:column;justify-content:center;text-align:center;font-size:92px;font-weight:700;line-height:1.12"><div>${esc(brandText(c.title[0]))}</div><div style="color:${BRAND.yellow}">${esc(brandText(c.title[1] ?? ""))}</div></div>`) };
  if (c.screen) { const h = CARD.head + screenH(c); return { h, html: cardBox(h, header(c)) }; }
  const row = (t: string, on: boolean) => `<div style="height:84px;border-top:2px solid #e6e8ee;display:flex;align-items:center;gap:26px;padding:0 34px;font-size:52px;font-weight:600;color:${BRAND.navy}"><span style="width:50px;height:50px;border-radius:9px;display:flex;align-items:center;justify-content:center;font:700 36px Inter;color:#fff;${on ? "background:#1aa587" : "border:4px solid #8d95ab"}">${on ? "✓" : ""}</span>${esc(brandText(t))}</div>`;
  const items = c.items ?? [], h = CARD.head + 84 * items.length;
  return { h, html: cardBox(h, header(c) + items.map((it, i) => row(it.text, i < ticked)).join("")) };
}
const screenH = (c: ShortCard) => { const r = c.screen![0].rect; return Math.round(CARD.w * r.h / r.w / 2) * 2; };

export async function short(id: string) {
  const s = loadShort(id), { spec, work } = s;
  const file = (f: string) => path.join(s.dir, f);
  for (const f of [...Object.values(spec.sources).map(x => x.file), spec.screen_file, spec.music_file])
    if (f && !fs.existsSync(file(f))) throw new Error(`${f} is missing from episodes/${id} (see short.yaml for where it comes from)`);

  // Timeline
  let t = 0;
  const starts: Record<string, number> = {};
  const clips = spec.clips.map(c => { const len = Math.round((c.out - c.in) / (c.speed ?? 1) * FPS) / FPS; const r = { ...c, t0: t, len }; starts[c.id] = t; t += len; return r; });
  const D = t, TOTAL = D + spec.end.seconds;
  const at = (ref: string) => { const [k, o] = ref.split("+"); if (!(k in starts) && k !== "end") throw new Error(`Unknown clip "${k}" in short.yaml`); return (k === "end" ? D : starts[k]) + (o ? +o : 0); };

  // Captions: text from the approved script, timing from the voice
  const words: { text: string; start: number; end: number; clip: string }[] = [];
  for (const c of clips) if (c.say) {
    const h = heard(file(spec.sources[c.src].file), work, c.src).filter(w => w.end > c.in + 0.05 && w.start < c.out - 0.05);
    const ws = align([{ id: c.id, narration: c.say }], h);
    const miss = ws.filter(w => !w.matched).length / ws.length;
    if (miss > 0.3) throw new Error(`Clip ${c.id}: the recording doesn't say "${c.say}"`);
    ws.forEach(w => words.push({ text: brandText(w.text), clip: c.id, start: c.t0 + Math.max(0, w.start - c.in), end: c.t0 + Math.min(c.len, w.end - c.in) }));
  }
  const groups: (typeof words)[] = [];
  for (const w of words) {
    const g = groups.at(-1), last = g?.at(-1);
    if (!g || last!.clip !== w.clip || /[.,?!]$/.test(last!.text) || g.length >= 3 || g.map(x => x.text).join(" ").length + w.text.length > 17) groups.push([w]); else g.push(w);
  }
  const jobs: RenderJob[] = [], A = path.join(work, "short-assets");
  fs.rmSync(A, { recursive: true, force: true }); fs.mkdirSync(A, { recursive: true });
  const capHtml = (g: typeof words, on: number) => `${css()}<div style="width:${W}px;height:200px;display:flex;align-items:center;justify-content:center"><div style="font-size:86px;font-weight:800;text-transform:uppercase;white-space:nowrap;letter-spacing:1px;color:#fff;-webkit-text-stroke:14px ${BRAND.navy};paint-order:stroke fill;word-spacing:6px">${g.map((w, i) => `<span style="${i === on ? `color:${BRAND.yellow};` : ""}${/^BidPak\b/.test(w.text) ? "text-transform:none" : ""}">${esc(w.text.replace(/[.,]$/, ""))}</span>`).join(" ")}</div></div>`;
  const blank = path.join(A, "blank.png");
  jobs.push({ html: `<div style="width:${W}px;height:200px"></div>`, width: W, height: 200, out: blank });
  const list = ["ffconcat version 1.0"]; let ct = 0;
  const add = (f: string, until: number) => { const a = Math.round(ct * FPS), b = Math.round(until * FPS); if (b > a) { list.push(`file '${f}'`, `duration ${f3((b - a) / FPS)}`); ct = b / FPS; } };
  groups.forEach((g, gi) => {
    add(blank, g[0].start);
    const next = groups[gi + 1]?.[0].start ?? D, stop = Math.min(next, g.at(-1)!.end + 0.25);
    g.forEach((w, i) => { const f = path.join(A, `c${gi}_${i}.png`); jobs.push({ html: capHtml(g, i), width: W, height: 200, out: f }); add(f, i + 1 < g.length ? g[i + 1].start : stop); });
  });
  add(blank, D + 1); list.push(`file '${blank}'`);
  fs.writeFileSync(path.join(A, "cap.ffconcat"), list.join("\n") + "\n");
  fs.writeFileSync(s.srt, writeSrt(groups.map(g => ({ start: g[0].start, end: g.at(-1)!.end, text: g.map(w => w.text).join(" ") }))));

  // Cards
  const layers: { png: string; h: number; a: number; b: number; slideIn: boolean; slideOut: boolean; screen?: ShortCard }[] = [];
  spec.cards.forEach((c, i) => {
    const a = at(c.from), b = at(c.to);
    const steps = [a, ...(c.items ?? []).map(it => at(it.at)), b];
    for (let k = 0; k + 1 < steps.length; k++) {
      if (steps[k + 1] <= steps[k]) continue;
      const { html, h } = cardHtml(c, k), png = path.join(A, `card${i}_${k}.png`);
      jobs.push({ html, width: CARD.w + 60, height: h + 60, out: png });
      layers.push({ png, h, a: steps[k], b: steps[k + 1], slideIn: k === 0 && a > 0, slideOut: k + 2 === steps.length, screen: c.screen ? c : undefined });
    }
  });
  const logo = imgData(path.join(ROOT, "assets", "bidpak-badge.png")), end = path.join(A, "end.png");
  jobs.push({ width: W, height: H, out: end, html: `${css()}<div style="width:${W}px;height:${H}px;background:radial-gradient(ellipse 60% 40% at 15% 15%,rgba(40,120,255,.5),transparent 70%),radial-gradient(ellipse 55% 45% at 90% 70%,rgba(0,150,255,.4),transparent 70%),${BRAND.navy};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:44px;text-align:center"><img src="${logo}" style="height:460px"><div style="font-size:124px;font-weight:700">${esc(spec.end.line)}</div><div style="font-size:84px;font-weight:700;color:${BRAND.yellow}">${esc(spec.end.url)}</div></div>` });
  console.log(`Rendering ${jobs.length} graphics…`);
  await renderPngs(jobs);

  // Picture
  const args: string[] = [], fc: string[] = []; let n = 0;
  const input = (...a: string[]) => { args.push(...a); return n++; };
  const srcIdx: Record<string, number> = {};
  clips.forEach((c, i) => {
    const k = input("-ss", f3(c.in), "-t", f3(c.out - c.in + 0.2), "-i", file(spec.sources[c.src].file));
    srcIdx[c.id] = k;
    const z = c.zoom ?? 1, sw = Math.round(W * z / 2) * 2, sh = Math.round(H * z / 2) * 2;
    // Move Kevin down to make room for the cards; the strip above repeats the plain backdrop's top row.
    fc.push(`[${k}:v]setpts=(PTS-STARTPTS)/${c.speed ?? 1},fps=${FPS},scale=${sw}:${sh}:flags=lanczos,crop=${W}:${H - spec.shift}:(iw-${W})/2:${Math.round((z - 1) * 260)},pad=${W}:${H}:0:${spec.shift},fillborders=top=${spec.shift}:mode=smear,trim=end_frame=${Math.round(c.len * FPS)},setpts=PTS-STARTPTS,setsar=1,format=yuv420p[v${i}]`);
    fc.push(c.mute ? `anullsrc=r=48000:cl=stereo,atrim=duration=${f3(c.len)}[a${i}]`
      : `[${k}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=duration=${f3(c.len)},afade=t=in:d=0.02,afade=t=out:st=${f3(c.len - 0.03)}:d=0.03,apad,atrim=duration=${f3(c.len)},asetpts=PTS-STARTPTS[a${i}]`);
  });
  fc.push(`${clips.map((_, i) => `[v${i}][a${i}]`).join("")}concat=n=${clips.length}:v=1:a=1[face][voice]`);
  let cur = "face";
  layers.forEach((l, i) => {
    const k = input("-loop", "1", "-framerate", String(FPS), "-t", f3(l.b - l.a), "-i", l.png);
    const off = l.h + CARD.y + 60, S = CARD.slide, ease = (u: string) => `(1-pow(1-clip(${u},0,1),3))`;
    const y0 = `${l.slideIn ? `-${off}*(1-${ease(`(t-${f3(l.a)})/${S}`)})` : ""}${l.slideOut ? `-${off}*(1-${ease(`(${f3(l.b)}-t)/${S}`)})` : ""}`;
    const en = `enable='between(t,${f3(l.a)},${f3(l.b - 0.5 / FPS)})'`;
    fc.push(`[${k}:v]setpts=PTS-STARTPTS+${f3(l.a)}/TB[q${i}];[${cur}][q${i}]overlay=x=${CARD.x - 30}:y='${CARD.y - 30}${y0}':eval=frame:eof_action=pass:${en}[k${i}]`); cur = `k${i}`;
    if (l.screen) {
      const sc = l.screen.screen!, lens = l.screen.screen_len ?? [], hh = screenH(l.screen);
      let used = 0;
      sc.forEach((x, j) => {
        const len = j + 1 < sc.length ? lens[j] : l.b - l.a - used, sp = x.speed ?? 1;
        const q = input("-ss", f3(x.start), "-t", f3(len * sp + 0.1), "-i", file(spec.screen_file!));
        fc.push(`[${q}:v]setpts=(PTS-STARTPTS)/${sp},fps=${FPS},crop=${x.rect.w}:${x.rect.h}:${x.rect.x}:${x.rect.y},scale=${CARD.w}:${hh}:flags=lanczos,setsar=1,tpad=stop_mode=clone:stop_duration=${f3(len)},trim=duration=${f3(len)},setpts=PTS-STARTPTS[p${i}_${j}]`);
        used += len;
      });
      const mask = path.join(A, `mask${i}.png`);
      const m = input("-loop", "1", "-framerate", String(FPS), "-t", f3(l.b - l.a), "-i", mask);
      jobs.length = 0; jobs.push({ width: CARD.w, height: hh, out: mask, html: `<div style="width:${CARD.w}px;height:${hh}px;background:#000"><div style="width:100%;height:100%;background:#fff;border-radius:0 0 24px 24px"></div></div>` });
      masks.push(...jobs);
      fc.push(`${sc.map((_, j) => `[p${i}_${j}]`).join("")}concat=n=${sc.length}:v=1:a=0,format=yuva420p[pp${i}];[${m}:v]format=gray[mm${i}];[pp${i}][mm${i}]alphamerge,setpts=PTS+${f3(l.a)}/TB[ps${i}]`);
      fc.push(`[${cur}][ps${i}]overlay=x=${CARD.x}:y='${CARD.y + CARD.head}${y0}':eval=frame:eof_action=pass:${en}[j${i}]`); cur = `j${i}`;
    }
  });
  await renderPngs(masks.splice(0));
  const cap = input("-f", "concat", "-safe", "0", "-i", path.join(A, "cap.ffconcat"));
  fc.push(`[${cap}:v]fps=${FPS},format=rgba[cap];[${cur}][cap]overlay=0:${CAP_Y - 100}:eof_action=pass,trim=duration=${f3(D)},format=yuv420p,setsar=1[main]`);
  const e = input("-loop", "1", "-framerate", String(FPS), "-t", f3(spec.end.seconds), "-i", end);
  fc.push(`[${e}:v]format=yuv420p,setsar=1,fade=t=in:d=0.25[endv];[main][endv]concat=n=2:v=1:a=0[v]`);

  // Sound: voice, quiet music bed, then -14 LUFS in two passes
  const mixIn = (() => {
    fc.push(`[voice]apad,atrim=duration=${f3(TOTAL)}[vo]`);
    if (!spec.music_file) { fc.push(`[vo]anull[mix]`); return; }
    const m = input("-stream_loop", "-1", "-i", file(spec.music_file));
    fc.push(`[${m}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=duration=${f3(TOTAL)},volume=${spec.music_db ?? -24}dB,afade=t=in:d=0.5,afade=t=out:st=${f3(TOTAL - 1.5)}:d=1.5[mu];[vo][mu]amix=inputs=2:duration=first:normalize=0[mix]`);
  });
  mixIn();
  const raw = path.join(work, "short-raw.mov");
  console.log(`Encoding… (${Math.round(performance.now() / 1000)} s so far)`);
  ffmpeg([...args, "-filter_complex", fc.join(";"), "-map", "[v]", "-map", "[mix]", "-t", f3(TOTAL), "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-pix_fmt", "yuv420p", "-r", String(FPS), "-c:a", "pcm_s16le", raw]);
  const target = "I=-14:TP=-1.5:LRA=11";
  const mz = ffmpeg(["-i", raw, "-vn", "-af", `loudnorm=${target}:print_format=json`, "-f", "null", "-"]);
  const js = JSON.parse(mz.slice(mz.lastIndexOf("{"), mz.lastIndexOf("}") + 1));
  ffmpeg(["-i", raw, "-c:v", "copy", "-af", `loudnorm=${target}:measured_I=${js.input_i}:measured_TP=${js.input_tp}:measured_LRA=${js.input_lra}:measured_thresh=${js.input_thresh}:offset=${js.target_offset}:linear=true`, "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", s.video]);
  fs.rmSync(raw);
  writeJson(path.join(work, "short-timeline.json"), { D, TOTAL, clips, cards: layers.map(l => ({ a: l.a, b: l.b })) });
  console.log(`wrote ${path.relative(ROOT, s.video)} (${duration(s.video).toFixed(1)} s)`);
  return qaShort(id);
}
const masks: RenderJob[] = [];

if (import.meta.url === `file://${process.argv[1]}`) {
  const id = process.argv[2];
  if (!id) { console.error("Usage: npm run short -- <episode-id>"); process.exit(1); }
  short(id).then(p => process.exit(p.length ? 1 : 0)).catch(e => { console.error(e.message); process.exit(1); });
}
