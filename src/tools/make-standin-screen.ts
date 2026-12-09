// Makes a labelled stand-in screen.mp4 for compositor tests (no BidPak recording needed).
import path from "node:path";
import { paths } from "../lib/episode.js";
import { renderPngs } from "../lib/render.js";
import { standInScreenHtml } from "../compositor/assets.js";
import { ffmpeg, duration } from "../lib/proc.js";

const id = process.argv[2];
if (!id) { console.error("Usage: tsx src/tools/make-standin-screen.ts <episode-id>"); process.exit(1); }
const p = paths(id);
const png = path.join(p.work, "standin.png");
await renderPngs([{ html: standInScreenHtml(), width: 1920, height: 1080, out: png }]);
const d = duration(p.avatar) + 1;
ffmpeg(["-loop", "1", "-framerate", "30", "-t", d.toFixed(2), "-i", png, "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", p.screen]);
console.log(`wrote ${path.relative(p.root, p.screen)} (${d.toFixed(1)} s stand-in)`);
