// Discover mode: screenshot + accessibility snapshot (roles and names) of a BidPak screen,
// so click paths use real role/name targets instead of guesses.
//   npm run discover -- --url /projects
//   npm run discover -- --episode EP01-200A-service-upgrade --upto s2   (runs the click path first)
//   add --stop-at "Schedule & Notify" to stop just before clicking that (a practice run that saves nothing)
import fs from "node:fs";
import path from "node:path";
import { authFile, VIEW, baseUrl } from "./config.js";
import { ensureSession } from "./session.js";
import { OVERLAY_SCRIPT } from "./overlay.js";
import { runAction } from "./actions.js";
import { loadEpisode, ROOT } from "../lib/episode.js";
import { launchBrowser } from "../lib/browser.js";

const args = process.argv.slice(2);
const opt = (k: string) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : undefined; };
const urlArg = opt("url"), epId = opt("episode"), upto = opt("upto"), stopAt = opt("stop-at");
if (!urlArg && !epId) { console.error("Usage: npm run discover -- --url /projects  |  --episode <id> [--upto <segment-id>]"); process.exit(1); }

const outDir = path.join(ROOT, "discover");
fs.mkdirSync(outDir, { recursive: true });
const browser = await launchBrowser();
try {
  await ensureSession(browser);
  const ctx = await browser.newContext({ viewport: VIEW, storageState: authFile() });
  await ctx.addInitScript(OVERLAY_SCRIPT);
  const page = await ctx.newPage();
  const base = baseUrl();
  let name: string;
  if (epId) {
    const { ep } = loadEpisode(epId);
    const log = (l: string) => console.log("  " + l);
    const fs0 = async (n: string) => { const f = path.join(outDir, `${epId}-setup-${n}.png`); await page.screenshot({ path: f }); return path.relative(ROOT, f); };
    for (const a of ep.setup ?? []) { console.log(`  setup: ${JSON.stringify(a)}`); await runAction({ page, baseUrl: base, fast: true, log, failShot: fs0 }, a); }
    let stopped = false;
    for (const s of ep.segments) {
      for (const a of s.actions ?? []) {
        if (stopAt && "click" in a && JSON.stringify((a as any).click).includes(JSON.stringify(stopAt).slice(1, -1))) {
          console.log(`  ${s.id}: stopping before clicking "${stopAt}" (practice run)`); stopped = true; break;
        }
        console.log(`  ${s.id}: ${JSON.stringify(a)}`);
        await runAction({ page, baseUrl: base, fast: true, log, failShot: async n => { const f = path.join(outDir, `${epId}-${s.id}-${n}.png`); await page.screenshot({ path: f }); return path.relative(ROOT, f); } }, a);
      }
      if (stopped || s.id === upto) break;
    }
    name = `${epId}${upto ? "-" + upto : ""}`;
  } else {
    await page.goto(base + (urlArg!.startsWith("/") ? urlArg : "/" + urlArg), { waitUntil: "domcontentloaded" });
    name = urlArg!.replace(/^\/+/, "").replace(/[^a-z0-9]+/gi, "-") || "home";
  }
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(500);
  const png = path.join(outDir, `${name}.png`), aria = path.join(outDir, `${name}.aria.yaml`);
  await page.screenshot({ path: png });
  fs.writeFileSync(aria, `# ${page.url()}\n` + (await page.locator("body").ariaSnapshot()));
  console.log(`Saved ${path.relative(ROOT, png)} and ${path.relative(ROOT, aria)}`);
  await ctx.close();
} catch (e: any) {
  console.error(e.message); process.exitCode = 1;
} finally { await browser.close(); }
