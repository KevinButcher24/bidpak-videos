// Stage B: drives BidPak in time with the narration and records screen.mp4.
//   npm run record -- <episode-id>
import fs from "node:fs";
import path from "node:path";
import { authFile, VIEW, baseUrl } from "./config.js";
import { ensureSession } from "./session.js";
import { OVERLAY_SCRIPT } from "./overlay.js";
import { runAction, ActionError, parseAction, describe } from "./actions.js";
import { loadEpisode, readJson, writeJson, Rect, ROOT } from "../lib/episode.js";
import { ffmpeg, duration } from "../lib/proc.js";
import { launchBrowser } from "../lib/browser.js";

const LEAD_IN = 0.5;
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

export async function record(id: string) {
  const { ep, p } = loadEpisode(id);
  if (!fs.existsSync(p.timing)) throw new Error("timing.json is missing. Run `npm run timing` first (it needs avatar.mp4).");
  const timing = readJson<{ segment: string; start: number; end: number }[]>(p.timing);
  if (timing.length !== ep.segments.length || timing.some((t, i) => t.segment !== ep.segments[i].id))
    throw new Error("timing.json doesn't match the segments in episode.yaml. Re-run `npm run timing`.");
  const base = baseUrl();
  const vidDir = path.join(p.work, "video");
  fs.rmSync(vidDir, { recursive: true, force: true });

  const logLines: string[] = [];
  const log = (l: string) => { logLines.push(l); console.log("  " + l); };
  const browser = await launchBrowser();
  let failed: string | null = null;
  const wall: { id: string; start: number; zooms: { at: number; rect: Rect }[] }[] = [];
  let tCloseCall = 0, clockStart = 0;
  try {
    await ensureSession(browser);
    const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1, storageState: authFile(), recordVideo: { dir: vidDir, size: VIEW } });
    await ctx.addInitScript(OVERLAY_SCRIPT);
    const page = await ctx.newPage();
    const failShot = async (n: string) => { const f = path.join(p.dir, `failed-${n}.png`); await page.screenshot({ path: f }); return path.relative(ROOT, f); };

    // Pre-roll (trimmed away later): open the first page before the clock starts.
    const s1 = ep.segments[0].actions ?? [];
    let startIdx = 0;
    if (ep.setup?.length) {
      for (const a of ep.setup) {
        try { await runAction({ page, baseUrl: base, fast: true, log, failShot }, a); }
        catch (e: any) { throw new ActionError(`Setup (before filming) failed: ${e.message?.split("\n")[0]}`); }
      }
    } else if (s1[0] && parseAction(s1[0]).verb === "goto") { await runAction({ page, baseUrl: base, fast: true, log, failShot }, s1[0]); startIdx = 1; }
    else await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
    if (await page.locator('input[type="password"]').count()) throw new ActionError("The login screen appeared in the recording. The saved session didn't work; run `npm run login`.");
    await page.mouse.move(VIEW.width * 0.55, VIEW.height * 0.5);
    await sleep(LEAD_IN * 1000);
    clockStart = Date.now();
    const now = () => (Date.now() - clockStart) / 1000;

    for (let i = 0; i < ep.segments.length; i++) {
      const seg = ep.segments[i], t = timing[i];
      const wait = t.start - now();
      if (wait > 0) await sleep(wait * 1000);
      const rec = { id: seg.id, start: Date.now(), zooms: [] as { at: number; rect: Rect }[] };
      wall.push(rec);
      log(`[${seg.id} @ ${t.start.toFixed(2)}s] ${(seg.actions ?? []).length} action(s)`);
      const acts = (seg.actions ?? []).slice(i === 0 ? startIdx : 0);
      for (const a of acts) {
        const t0 = Date.now();
        const { verb, arg } = parseAction(a);
        try {
          await runAction({ page, baseUrl: base, log, failShot, onZoom: rect => rec.zooms.push({ at: Date.now(), rect }) }, a);
        } catch (e: any) {
          const msg = e instanceof ActionError ? e.message : `Something went wrong during ${verb} ${verb === "goto" || verb === "wait" ? arg : describe(arg)}: ${e.message?.split("\n")[0]}`;
          log(`FAILED (${seg.id}): ${msg}`);
          throw new ActionError(msg);
        }
        log(`  ok  ${verb} ${verb === "goto" || verb === "wait" ? arg : describe(verb === "fill" || verb === "select" ? { ...arg, value: undefined } : arg)} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
      }
      const over = now() - t.end;
      if (over > 0.05) log(`OVER TIME: ${seg.id} actions finished ${over.toFixed(1)} s after its narration ended`);
    }
    // Hold on the final screen until the voice ends.
    const tail = timing.at(-1)!.end - now();
    if (tail > 0) await sleep(tail * 1000);
    tCloseCall = Date.now();
    await ctx.close();
  } catch (e: any) {
    failed = e.message;
  } finally {
    await browser.close();
  }

  // Cleanup (not recorded): delete/archive the demo project.
  if (ep.cleanup?.length) await cleanup(ep.cleanup, base).catch(e => logLines.push(`WARNING: cleanup didn't finish: ${e.message}`));

  fs.writeFileSync(p.actionsLog, `# ${ep.id}  recorded ${new Date().toISOString()}\n` + logLines.join("\n") + "\n");
  if (failed) throw new Error(`Recording stopped: ${failed}\n(see actions.log)`);

  // Convert to 30 fps H.264 and work out where each segment sits in the video.
  const webm = fs.readdirSync(vidDir).find(f => f.endsWith(".webm"));
  if (!webm) throw new Error("Playwright didn't produce a video file.");
  const webmPath = path.join(vidDir, webm);
  ffmpeg(["-i", webmPath, "-r", "30", "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-pix_fmt", "yuv420p", "-an", p.screen]);
  const vd = duration(webmPath);
  const videoStartWall = tCloseCall - vd * 1000;            // calibrated from the real video length
  const toVid = (w: number) => +((w - videoStartWall) / 1000).toFixed(3);
  // If the clicks ran past the end of the voice, the last segment runs until the browser closed.
  const endWall = Math.max(clockStart + timing.at(-1)!.end * 1000, tCloseCall);
  const screenTiming = {
    leadIn: LEAD_IN,
    segments: wall.map((w, i) => ({ id: w.id, start: toVid(w.start), end: toVid(i + 1 < wall.length ? wall[i + 1].start : endWall), zooms: w.zooms.map(z => ({ at: toVid(z.at), rect: z.rect })) })),
  };
  writeJson(p.screenTiming, screenTiming);
  console.log(`Wrote ${path.relative(ROOT, p.screen)} (${vd.toFixed(1)} s) and screen-timing.json`);
}

async function cleanup(actions: any[], base: string) {
  const browser = await launchBrowser();
  try {
    const ctx = await browser.newContext({ viewport: VIEW, storageState: authFile() });
    const page = await ctx.newPage();
    // Each `goto` starts a block; a failure skips the rest of that block only, so one
    // missing record (e.g. the project never got created) doesn't leave the customer behind.
    const errors: string[] = [];
    let skipping = false;
    for (const a of actions) {
      if (parseAction(a).verb === "goto") skipping = false;
      if (skipping) continue;
      try { await runAction({ page, baseUrl: base, fast: true, log: () => {}, failShot: async () => "" }, a); }
      catch (e: any) { errors.push(e.message?.split("\n")[0]); skipping = true; }
    }
    if (errors.length) throw new Error(errors.join(" | "));
    await ctx.close();
  } finally { await browser.close(); }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const id = process.argv[2];
  if (!id) { console.error("Usage: npm run record -- <episode-id>"); process.exit(1); }
  record(id).catch(e => { console.error(e.message); process.exit(1); });
}
