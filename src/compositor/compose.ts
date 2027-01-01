// Stage C: screen.mp4 + avatar.mp4 + timing -> EPxx_16x9.mp4, EPxx_9x16.mp4, EPxx.srt, thumbnail.jpg
import fs from "node:fs";
import path from "node:path";
import { loadEpisode, readJson, writeJson, Episode, Paths, Rect } from "../lib/episode.js";
import { BRAND } from "../lib/brand.js";
import { ffmpeg, duration, run, python } from "../lib/proc.js";
import { renderPngs, imgData, RenderJob } from "../lib/render.js";
import { ScriptWord } from "../timing/align.js";
import { writeSrt } from "../timing/srt.js";
import { buildCaptions, Caption } from "./captions.js";
import * as A from "./assets.js";

const FPS = 30;
const INTRO = 3, OUTRO = 4;
const ENCODE = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-r", String(FPS),
  "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart"];

// Layout constants
const L = { w: 1920, h: 1080, bubble: 300, margin: 40, ringPad: 30, capBottom: 1080 - 140, capFont: 46 };
const V = { w: 1080, h: 1920, bubble: 420, bubbleBottom: 140, ringPad: 34, screenY: 260, screenH: 900, capCenter: 1258, capFont: 50 };

interface Seg { segment: string; start: number; end: number }
interface ScreenTiming { leadIn: number; segments: { id: string; start: number; end: number; zooms?: { at: number; rect: Rect }[] }[] }

const f3 = (n: number) => n.toFixed(3);

// ---------- helpers ----------

/** Piecewise eased value as an ffmpeg expression of variable `tv`, 0.4 s smoothstep at each keyframe. */
function easedExpr(keys: { t: number; v: number }[], tv: string, dur = 0.4, reg = 0): string {
  if (!keys.length) return "0";
  let e = f3(keys[0].v);
  for (let i = 1; i < keys.length; i++) {
    const dv = keys[i].v - keys[i - 1].v;
    if (Math.abs(dv) < 1e-6) continue;
    const u = `st(${reg},clip((${tv}-${f3(keys[i].t)})/${dur},0,1))`;
    e += `+(${f3(dv)})*(${u}*ld(${reg})*(3-2*ld(${reg})))`;
  }
  return e;
}

function overlaps(a: Rect, b: Rect) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** Map a screen-recording time to voice time using per-segment retiming. */
function screenToVoice(t: number, st: ScreenTiming, timing: Seg[]) {
  for (let i = 0; i < st.segments.length; i++) {
    const s = st.segments[i], v = timing[i];
    if (t >= s.start && t <= s.end) {
      const k = Math.min(1, (v.end - v.start) / Math.max(0.001, s.end - s.start));
      return v.start + (t - s.start) * k;
    }
  }
  return t;
}

// ---------- stages ----------

interface Cut { seg: number; input: number; dur: number; align: "start" | "end" }

/** Cutaway clips in episode.yaml (and rendered graphics), as extra ffmpeg inputs numbered from firstInput. */
function cutaways(ep: Episode, p: Paths, firstInput: number, graphics: Record<number, string> = {}): { cuts: Cut[]; args: string[] } {
  const cuts: Cut[] = [], args: string[] = [];
  ep.segments.forEach((s, i) => {
    if (graphics[i]) {
      cuts.push({ seg: i, input: firstInput + cuts.length, dur: duration(graphics[i]), align: "start" });
      args.push("-i", graphics[i]);
      return;
    }
    if (!s.cutaway) return;
    const file = path.join(p.dir, s.cutaway.file);
    if (!fs.existsSync(file)) throw new Error(`Cutaway clip ${s.cutaway.file} (segment ${s.id}) not found in ${path.relative(p.root, p.dir)}`);
    cuts.push({ seg: i, input: firstInput + cuts.length, dur: duration(file), align: s.cutaway.align ?? "end" });
    args.push("-i", file);
  });
  return { cuts, args };
}

function screenFilter(p: Paths, timing: Seg[], D: number, warnings: string[], cuts: Cut[] = []): { filter: string; st: ScreenTiming | null } {
  const base = `scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=${BRAND.navy},fps=${FPS},setsar=1`;
  if (!fs.existsSync(p.screenTiming)) {
    warnings.push("No screen-timing.json: screen.mp4 used as-is from the start (fine for tests, not for real episodes).");
    return { filter: `[0:v]${base},tpad=stop_mode=clone:stop_duration=${f3(D)},trim=duration=${f3(D)},setpts=PTS-STARTPTS[scr]`, st: null };
  }
  const st = readJson<ScreenTiming>(p.screenTiming);
  if (st.segments.length !== timing.length) throw new Error("screen-timing.json and timing.json have different segments. Re-record the screen.");
  const parts: string[] = [];
  const n = timing.length;
  parts.push(`[0:v]${base},split=${n}${timing.map((_, i) => `[s${i}]`).join("")}`);
  timing.forEach((v, i) => {
    const s = st.segments[i];
    const cut = cuts.find(c => c.seg === i);
    const segVd = v.end - v.start;
    const cd = cut ? Math.min(cut.dur, segVd) : 0;
    const sd = s.end - s.start, vd = segVd - cd;   // the screen fills what the cutaway doesn't
    let chain = `[s${i}]trim=start=${f3(s.start)}:end=${f3(s.end)},setpts=PTS-STARTPTS`;
    if (sd > vd + 0.02) {
      chain += `,setpts=PTS*${f3(vd / sd)}`;
      if (sd / vd > 1.25) warnings.push(`Segment ${v.segment}: screen actions ran ${(sd - vd).toFixed(1)} s long, sped up ${(sd / vd).toFixed(2)}x to stay in sync.`);
    } else if (sd < vd) {
      chain += `,tpad=stop_mode=clone:stop_duration=${f3(vd - sd + 0.1)}`;
    }
    if (cut && vd < 0.05) {   // the graphic or clip covers the whole segment
      parts.push(`[s${i}]trim=duration=0.04,nullsink`);
      parts.push(`[${cut.input}:v]${base},tpad=stop_mode=clone:stop_duration=1,trim=duration=${f3(segVd)},setpts=PTS-STARTPTS[r${i}]`);
      return;
    }
    if (!cut) {
      chain += `,fps=${FPS},trim=duration=${f3(vd)},setpts=PTS-STARTPTS[r${i}]`;
      parts.push(chain);
      return;
    }
    chain += `,fps=${FPS},trim=duration=${f3(vd)},setpts=PTS-STARTPTS[rs${i}]`;
    parts.push(chain);
    parts.push(`[${cut.input}:v]${base},trim=duration=${f3(cd)},setpts=PTS-STARTPTS[rc${i}]`);
    const order = cut.align === "start" ? `[rc${i}][rs${i}]` : `[rs${i}][rc${i}]`;
    parts.push(`${order}concat=n=2:v=1:a=0,trim=duration=${f3(segVd)},setpts=PTS-STARTPTS[r${i}]`);
  });
  parts.push(`${timing.map((_, i) => `[r${i}]`).join("")}concat=n=${n}:v=1:a=0,trim=duration=${f3(D)},setpts=PTS-STARTPTS[scr]`);
  return { filter: parts.join(";"), st };
}

/** Each segment's graphic as a clip as long as the segment, items appearing on their cue words. */
async function buildGraphics(ep: Episode, p: Paths, timing: Seg[], words: ScriptWord[]): Promise<Record<number, string>> {
  const out: Record<number, string> = {};
  const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const [i, s] of ep.segments.entries()) {
    const g = s.graphic;
    if (!g) continue;
    const t0 = timing[i].start, segVd = timing[i].end - t0;
    const sw = words.filter(w => (w as any).seg === s.id);
    let from = 0;
    const at = g.items.map(it => {
      if (!it.cue) return 0;
      const cue = it.cue.split(/\s+/).map(norm).filter(Boolean);
      for (let k = from; k <= sw.length - cue.length; k++)
        if (cue.every((c, j) => norm(sw[k + j].text) === c)) { from = k + cue.length; return Math.max(0, sw[k].start - t0); }
      console.log(`  warning: graphic cue "${it.cue}" not found in ${s.id}; shown at the start`);
      return 0;
    });
    const dir = path.join(p.work, "graphics", s.id);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const jobs: RenderJob[] = [], list: string[] = ["ffconcat version 1.0"];
    const frames: { file: string; t: number }[] = [];
    const add = (shown: number, fresh: number, t: number) => {
      const file = path.join(dir, `g${String(frames.length).padStart(3, "0")}.png`);
      jobs.push({ html: A.graphicHtml(g, shown, fresh), width: 1920, height: 1080, out: file });
      frames.push({ file, t });
    };
    // Items cued at the same moment (or at 0) come in together.
    let shown = 0;
    add(0, 1, 0);
    while (shown < g.items.length) {
      const t = at[shown];
      let n = shown + 1;
      while (n < g.items.length && at[n] <= t + 0.05) n++;
      for (const [k, fr] of [0.3, 0.65, 1].entries()) add(n, fr, t + k * 0.1);
      // when several land together, render them all fully visible except a fade on the last
      shown = n;
    }
    await renderPngs(jobs);
    frames.forEach((f, k) => {
      const end = k + 1 < frames.length ? frames[k + 1].t : segVd;
      const d = Math.max(end - f.t, 1 / FPS);
      if (d >= 1 / FPS) list.push(`file '${f.file}'`, `duration ${f3(d)}`);
    });
    list.push(`file '${frames[frames.length - 1].file}'`);
    const lst = path.join(dir, "list.ffconcat"), mp4 = path.join(p.work, `graphic_${s.id}.mp4`);
    fs.writeFileSync(lst, list.join("\n") + "\n");
    ffmpeg(["-f", "concat", "-safe", "0", "-i", lst, "-vf", `fps=${FPS},format=yuv420p`, "-t", f3(segVd), "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", mp4]);
    out[i] = mp4;
    console.log(`  graphic for ${s.id}: ${g.items.length} item(s) at ${at.map(a => a.toFixed(1)).join(", ")} s`);
  }
  return out;
}

/** Normalized voice with intro/outro silence: -14 LUFS, -1 dBTP (two-pass loudnorm). */
function buildAudio(p: Paths, total: number): { file: string; measured: any } {
  const out = path.join(p.work, "voice.wav");
  // TP target has 0.5 dB headroom because AAC encoding nudges peaks up slightly.
  const target = "I=-14:TP=-1.5:LRA=11";
  const m = ffmpeg(["-i", p.avatar, "-vn", "-af", `loudnorm=${target}:print_format=json`, "-f", "null", "-"]);
  const js = JSON.parse(m.slice(m.lastIndexOf("{"), m.lastIndexOf("}") + 1));
  const norm = `loudnorm=${target}:measured_I=${js.input_i}:measured_TP=${js.input_tp}:measured_LRA=${js.input_lra}:measured_thresh=${js.input_thresh}:offset=${js.target_offset}:linear=true`;
  const sil = (d: number, l: string) => `anullsrc=r=48000:cl=stereo,atrim=duration=${f3(d)}[${l}]`;
  const fc = [sil(INTRO, "pre"), sil(OUTRO + 1, "post"),
    `[0:a]${norm},aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[voice]`,
    `[pre][voice][post]concat=n=3:v=0:a=1,atrim=duration=${f3(total)}[out]`].join(";");
  ffmpeg(["-i", p.avatar, "-filter_complex", fc, "-map", "[out]", "-c:a", "pcm_s16le", out]);
  return { file: out, measured: js };
}

/** Render caption PNGs and an ffconcat list that shows each one at its time. */
function captionTrack(dir: string, caps: Caption[], D: number, jobs: RenderJob[], w: number, h: number, style: Parameters<typeof A.captionHtml>[3]) {
  fs.mkdirSync(dir, { recursive: true });
  const blank = path.join(dir, "blank.png");
  jobs.push({ html: A.captionHtml(w, h, null, style), width: w, height: h, out: blank });
  const lines = ["ffconcat version 1.0"];
  let t = 0;
  const add = (f: string, d: number) => { if (d > 0.001) lines.push(`file '${f}'`, `duration ${f3(d)}`); };
  caps.forEach((c, i) => {
    const f = path.join(dir, `c${String(i).padStart(3, "0")}.png`);
    jobs.push({ html: A.captionHtml(w, h, c, style), width: w, height: h, out: f });
    const s = Math.max(t, Math.min(c.start, D)), e = Math.min(c.end, D);
    add(blank, s - t); add(f, e - s); t = Math.max(t, e);
  });
  add(blank, Math.max(0.1, D - t + 1));
  lines.push(`file '${blank}'`);
  const list = path.join(dir, "captions.ffconcat");
  fs.writeFileSync(list, lines.join("\n") + "\n");
  return list;
}

interface Crop { x: number; y: number; size: number; pad: number; padColor?: string }

/** Square crop around the face; zoom < 1 widens it, filling any area past the frame with the background colour. */
function faceCrop(face: { x: number; y: number; size: number; face?: number[] }, zoom: number, w: number, h: number, faceY?: number): Crop {
  if (!zoom || zoom >= 1) return { x: face.x, y: face.y, size: face.size, pad: 0 };
  const size = Math.round(face.size / zoom / 2) * 2;
  const [cx, cy] = face.face ?? [face.x + face.size / 2, face.y + face.size / 2];
  // Face centre height in the bubble (0 top, 1 bottom); default keeps it where the unzoomed crop had it.
  const ry = faceY ?? (cy - face.y) / face.size;
  const pad = Math.max(0, Math.ceil((size - w) / 2 / 2) * 2);
  const x = Math.min(Math.max(Math.round(cx - size / 2) + pad, 0), w + 2 * pad - size);
  const y = Math.min(Math.max(Math.round(cy - ry * size), 0), Math.max(h - size, 0));
  return { x, y, size: Math.min(size, h), pad };
}

/** Colour of the avatar's top-left corner (its backdrop), as 0xRRGGBB. */
function backgroundColour(avatar: string, tmp: string) {
  ffmpeg(["-ss", "1", "-i", avatar, "-frames:v", "1", "-vf", "crop=16:16:8:8,scale=1:1:flags=area", "-f", "rawvideo", "-pix_fmt", "rgb24", tmp]);
  const [r, g, b] = fs.readFileSync(tmp);
  return "0x" + [r, g, b].map(v => v.toString(16).padStart(2, "0")).join("");
}

function cropFilter(c: Crop) {
  const pad = c.pad ? `pad=iw+${2 * c.pad}:ih:${c.pad}:0:color=${c.padColor ?? BRAND.keyGreen},` : "";
  return `${pad}crop=${c.size}:${c.size}:${c.x}:${c.y}`;
}

function bubbleChain(input: string, face: Crop, d: number, maskIn: string, label: string) {
  return `color=c=${BRAND.navy}:s=${d}x${d}:r=${FPS}[bg_${label}];` +
    `${input}fps=${FPS},${cropFilter(face)},scale=${d}:${d}:flags=lanczos,chromakey=${BRAND.keyGreen}:0.10:0.06[fk_${label}];` +
    `[bg_${label}][fk_${label}]overlay=shortest=1,format=yuva420p[fb_${label}];` +
    `${maskIn}format=gray,scale=${d}:${d}[m_${label}];[fb_${label}][m_${label}]alphamerge[${label}]`;
}

function cardIn(png: string, dur: number, fadeIn: boolean, fadeOut: boolean, w: number, h: number, label: string, idx: number) {
  const fades = [fadeIn ? `fade=t=in:st=0:d=0.4` : "", fadeOut ? `fade=t=out:st=${f3(dur - 0.5)}:d=0.5` : ""].filter(Boolean).join(",");
  return { args: ["-loop", "1", "-t", f3(dur), "-framerate", String(FPS), "-i", png],
    filter: `[${idx}:v]scale=${w}:${h},fps=${FPS},format=yuv420p,setsar=1${fades ? "," + fades : ""}[${label}]` };
}

// ---------- main ----------

export async function compose(id: string, opts: { only?: "16x9" | "9x16" } = {}) {
  const { ep, p } = loadEpisode(id);
  for (const f of [p.avatar, p.screen, p.timing]) if (!fs.existsSync(f)) throw new Error(`Missing ${path.relative(p.root, f)}. Run the earlier stages first.`);
  const timing = readJson<Seg[]>(p.timing);
  if (!fs.existsSync(p.words)) throw new Error("Word timings missing; run `npm run timing` first.");
  const words = readJson<ScriptWord[]>(p.words);
  const D = duration(p.avatar);
  const TOTAL = INTRO + D + OUTRO;
  const warnings: string[] = [];
  const assets = path.join(p.work, "assets");
  fs.mkdirSync(assets, { recursive: true });
  // Round badge reads best on the navy cards; fall back to the wide logo.
  const logo = imgData(path.join(p.root, "assets", "bidpak-badge.png")) ?? imgData(path.join(p.root, "assets", "bidpak-logo.png"));
  if (!logo) warnings.push("No logo in assets/ (bidpak-badge.png or bidpak-logo.png): intro/outro show a placeholder.");

  // Face crop (once, cached)
  const faceFile = path.join(p.work, "face.json");
  if (!fs.existsSync(faceFile) || fs.statSync(faceFile).mtimeMs < fs.statSync(p.avatar).mtimeMs)
    console.log(run(python(), ["src/compositor/detect_face.py", p.avatar, faceFile]).trim());
  const faceRaw = readJson<{ x: number; y: number; size: number; face?: number[]; frames_with_face: number }>(faceFile);
  const [avW, avH] = run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", p.avatar]).trim().split(",").map(Number);
  const face = faceCrop(faceRaw, ep.face_zoom ?? 1, avW, avH, ep.face_y);
  if (face.pad) face.padColor = backgroundColour(p.avatar, path.join(p.work, "bg-sample.rgb"));
  if (faceRaw.frames_with_face < 10) warnings.push(`Face found in only ${faceRaw.frames_with_face}/30 frames: check the bubble framing.`);

  // Captions
  const caps = buildCaptions(words, { rewrites: ep.caption_rewrites, highlight: ep.highlight_words });
  fs.writeFileSync(path.join(p.out, `${p.epNum}.srt`), writeSrt(caps.map(c => ({ start: c.start + INTRO, end: c.end + INTRO, text: c.lines.join("\n") }))));
  writeJson(path.join(p.work, "captions.json"), caps);

  // Graphics
  const jobs: RenderJob[] = [];
  const png = (name: string) => path.join(assets, name);
  const cta = ep.cta ?? BRAND.defaultCta;
  const series = ep.series ?? BRAND.showName;
  jobs.push({ html: A.introHtml(1920, 1080, ep.title, logo, series), width: 1920, height: 1080, out: png("intro_16x9.png") });
  jobs.push({ html: A.outroHtml(1920, 1080, cta, logo, ep.outro_series ? series : undefined), width: 1920, height: 1080, out: png("outro_16x9.png") });
  jobs.push({ html: A.introHtml(1080, 1920, ep.title, logo, series), width: 1080, height: 1920, out: png("intro_9x16.png") });
  jobs.push({ html: A.outroHtml(1080, 1920, cta, logo, ep.outro_series ? series : undefined), width: 1080, height: 1920, out: png("outro_9x16.png") });
  jobs.push({ html: A.maskHtml(L.bubble), width: L.bubble, height: L.bubble, out: png("mask_l.png") });
  jobs.push({ html: A.ringHtml(L.bubble, L.ringPad), width: L.bubble + 2 * L.ringPad, height: L.bubble + 2 * L.ringPad, out: png("ring_l.png") });
  jobs.push({ html: A.maskHtml(V.bubble), width: V.bubble, height: V.bubble, out: png("mask_v.png") });
  jobs.push({ html: A.ringHtml(V.bubble, V.ringPad, 7), width: V.bubble + 2 * V.ringPad, height: V.bubble + 2 * V.ringPad, out: png("ring_v.png") });
  jobs.push({ html: A.verticalBgHtml(ep.short_title, logo, series), width: 1080, height: 1920, out: png("vertical_bg.png") });
  const capL = captionTrack(path.join(assets, "cap_l"), caps, D, jobs, 1920, 1080, { fontSize: L.capFont, bottomY: L.capBottom });
  const capV = captionTrack(path.join(assets, "cap_v"), caps, D, jobs, 1080, 1920, { fontSize: V.capFont, centerY: V.capCenter });
  console.log(`Rendering ${jobs.length} graphics…`);
  await renderPngs(jobs);
  const graphics = await buildGraphics(ep, p, timing, words);

  console.log("Normalizing voice to -14 LUFS…");
  const audio = buildAudio(p, TOTAL);
  const results: Record<string, string> = {};

  // ----- Landscape -----
  if (opts.only !== "9x16") {
    const out = path.join(p.out, `${p.epNum}_16x9.mp4`);
    const cutL = cutaways(ep, p, 8, graphics);
    const scr = screenFilter(p, timing, D, warnings, cutL.cuts);
    const bx = L.w - L.margin - L.bubble, by = L.h - L.margin - L.bubble, leftX = L.margin;
    const bubbleBox: Rect = { x: bx - 20, y: by - 20, w: L.bubble + 40, h: L.bubble + 40 };
    const sides = ep.segments.map(s => {
      if (s.bubble) return s.bubble;
      const f = s.focus;
      const partial = f && f.w * f.h < 0.85 * L.w * L.h;
      const guarded = [...(ep.protect ?? []), ...(s.protect ?? [])].some(r => overlaps(r, bubbleBox));
      return guarded || (partial && overlaps(f!, bubbleBox)) ? "left" : "right";
    });
    sides.forEach((side, i) => side === "left" && console.log(`  bubble bottom-left during ${ep.segments[i].id} (keeps the corner clear)`));
    const xKeys = timing.map((t, i) => ({ t: t.start, v: sides[i] === "left" ? leftX : bx }));
    const xExpr = easedExpr(xKeys, "t", 0.25);
    const intro = cardIn(png("intro_16x9.png"), INTRO, false, false, 1920, 1080, "intro", 5);
    const outro = cardIn(png("outro_16x9.png"), OUTRO, true, true, 1920, 1080, "outro", 6);
    const filter = [
      scr.filter,
      bubbleChain("[1:v]", face, L.bubble, "[3:v]", "bub"),
      `[scr][bub]overlay=x='${xExpr}':y=${by}:eval=frame:shortest=1[a1]`,
      `[a1][4:v]overlay=x='${xExpr}-${L.ringPad}':y=${by - L.ringPad}:eval=frame[a2]`,
      `[2:v]fps=${FPS},format=rgba[cap]`,
      `[a2][cap]overlay=0:0:shortest=1,trim=duration=${f3(D)},format=yuv420p,setsar=1,fade=t=in:st=0:d=0.3[main]`,
      intro.filter, outro.filter,
      `[intro][main][outro]concat=n=3:v=1:a=0[v]`,
    ].join(";");
    console.log("Encoding landscape…");
    ffmpeg([
      "-i", p.screen, "-i", p.avatar,
      "-f", "concat", "-safe", "0", "-i", capL,
      "-loop", "1", "-t", f3(D), "-i", png("mask_l.png"),
      "-loop", "1", "-t", f3(D), "-i", png("ring_l.png"),
      ...intro.args, ...outro.args,
      "-i", audio.file, ...cutL.args,
      "-filter_complex", filter, "-map", "[v]", "-map", "7:a", "-t", f3(TOTAL), ...ENCODE, out,
    ]);
    results["16x9"] = out;

    // Thumbnail: clean screen frame from mid-episode + Kevin's face + title band
    const frame = path.join(assets, "thumb_frame.png"), faceImg = path.join(assets, "thumb_face.png");
    const st0 = scr.st ? scr.st.segments[0].start : 0;
    ffmpeg(["-ss", f3(st0 + D / 2), "-i", p.screen, "-frames:v", "1", "-vf", "scale=1280:720", frame]);
    ffmpeg(["-ss", f3(Math.min(2, D / 2)), "-i", p.avatar, "-frames:v", "1", "-vf", `${cropFilter(face)},scale=400:400`, faceImg]);
    const thumbPng = path.join(assets, "thumbnail.png");
    await renderPngs([{ html: A.thumbnailHtml(imgData(frame)!, ep.title, imgData(faceImg), ep.series ?? BRAND.showName), width: 1280, height: 720, out: thumbPng }]);
    ffmpeg(["-i", thumbPng, "-q:v", "2", path.join(p.out, "thumbnail.jpg")]);
  }

  // ----- Vertical -----
  if (opts.only !== "16x9") {
    const out = path.join(p.out, `${p.epNum}_9x16.mp4`);
    const cutV = cutaways(ep, p, 9, graphics);
    const scr = screenFilter(p, timing, D, opts.only ? warnings : [], cutV.cuts);
    // Screen padded to the screen-window aspect so zoompan never distorts.
    const aspect = V.w / V.screenH, PW = 1920, PH = Math.round(PW / aspect), off = Math.round((PH - 1080) / 2);
    const keyFor = (r: Rect) => {
      const cw = Math.min(PW, Math.max(r.w * 1.06, r.h * 1.06 * aspect, PW / 3)); // never zoom past 3x
      return { cw, cx: r.x + r.w / 2, cy: r.y + r.h / 2 + off };
    };
    const keys: { t: number; cw: number; cx: number; cy: number }[] = [];
    ep.segments.forEach((s, i) => keys.push({ t: timing[i].start, ...keyFor(s.focus ?? { x: 0, y: 0, w: 1920, h: 1080 }) }));
    if (scr.st) scr.st.segments.forEach(s => (s.zooms ?? []).forEach(z => keys.push({ t: screenToVoice(z.at, scr.st!, timing), ...keyFor(z.rect) })));
    keys.sort((a, b) => a.t - b.t);
    const cwE = easedExpr(keys.map(k => ({ t: k.t, v: k.cw })), "it", 0.4, 0);
    const cxE = easedExpr(keys.map(k => ({ t: k.t, v: k.cx })), "it", 0.4, 1);
    const cyE = easedExpr(keys.map(k => ({ t: k.t, v: k.cy })), "it", 0.4, 2);
    const zp = `zoompan=z='${PW}/(${cwE})':x='clip(${cxE}-iw/zoom/2,0,iw-iw/zoom)':y='clip(${cyE}-ih/zoom/2,0,ih-ih/zoom)':d=1:s=${V.w}x${V.screenH}:fps=${FPS}`;
    const bx = (V.w - V.bubble) / 2, by = V.h - V.bubbleBottom - V.bubble;
    const intro = cardIn(png("intro_9x16.png"), INTRO, false, false, 1080, 1920, "intro", 6);
    const outro = cardIn(png("outro_9x16.png"), OUTRO, true, true, 1080, 1920, "outro", 7);
    const filter = [
      scr.filter,
      `[scr]pad=${PW}:${PH}:0:${off}:color=${BRAND.navy},${zp},setsar=1[zs]`,
      `[5:v]fps=${FPS},format=yuv420p,setsar=1[vbg]`,
      `[vbg][zs]overlay=0:${V.screenY}:shortest=1[b1]`,
      bubbleChain("[1:v]", face, V.bubble, "[3:v]", "bub"),
      `[b1][bub]overlay=${bx}:${by}:shortest=1[b2]`,
      `[b2][4:v]overlay=${bx - V.ringPad}:${by - V.ringPad}[b3]`,
      `[2:v]fps=${FPS},format=rgba[cap]`,
      `[b3][cap]overlay=0:0:shortest=1,trim=duration=${f3(D)},format=yuv420p,setsar=1,fade=t=in:st=0:d=0.3[main]`,
      intro.filter, outro.filter,
      `[intro][main][outro]concat=n=3:v=1:a=0[v]`,
    ].join(";");
    console.log("Encoding vertical…");
    ffmpeg([
      "-i", p.screen, "-i", p.avatar,
      "-f", "concat", "-safe", "0", "-i", capV,
      "-loop", "1", "-t", f3(D), "-i", png("mask_v.png"),
      "-loop", "1", "-t", f3(D), "-i", png("ring_v.png"),
      "-loop", "1", "-t", f3(D), "-framerate", String(FPS), "-i", png("vertical_bg.png"),
      ...intro.args, ...outro.args,
      "-i", audio.file, ...cutV.args,
      "-filter_complex", filter, "-map", "[v]", "-map", "8:a", "-t", f3(TOTAL), ...ENCODE, out,
    ]);
    results["9x16"] = out;
  }

  writeJson(path.join(p.work, "compose-result.json"), { results, warnings, loudnessInput: audio.measured, voiceDuration: D, intro: INTRO, outro: OUTRO });
  warnings.forEach(w => console.log("  warning: " + w));
  Object.values(results).forEach(r => console.log("  wrote " + path.relative(p.root, r)));
  return { results, warnings };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [id, flag] = process.argv.slice(2);
  if (!id) { console.error("Usage: npm run compose -- <episode-id> [--16x9|--9x16]"); process.exit(1); }
  const only = flag === "--16x9" ? "16x9" : flag === "--9x16" ? "9x16" : undefined;
  compose(id, { only }).catch(e => { console.error(e.message); process.exit(1); });
}
