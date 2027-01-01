// Runs episode.yaml actions against a page with human-looking pacing.
import type { Page, Locator } from "playwright";
import type { Action, Rect } from "../lib/episode.js";

export const FIND_TIMEOUT = 8000;

export interface RunCtx {
  page: Page;
  baseUrl: string;
  fast?: boolean;                        // discover mode: no human pacing
  log: (line: string) => void;
  onZoom?: (rect: Rect) => void;         // vertical-cut zoom keyframes
  failShot: (name: string) => Promise<string>;
}

export class ActionError extends Error {}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

const VERBS = ["goto", "click", "fill", "select", "hover", "highlight", "scroll_to", "wait", "zoom", "press"] as const;
type Verb = typeof VERBS[number];

export function parseAction(a: Action): { verb: Verb; arg: any } {
  const keys = Object.keys(a);
  const verb = keys.find(k => (VERBS as readonly string[]).includes(k)) as Verb | undefined;
  if (!verb || keys.length !== 1) throw new ActionError(`Unknown action ${JSON.stringify(a)}. Use one of: ${VERBS.join(", ")}`);
  return { verb, arg: a[verb] };
}

/** Plain-English name of a target, for logs and error messages. */
export function describe(t: any): string {
  if (typeof t === "string") return `"${t}"`;
  if (t.role && t.name) return `the '${t.name}' ${t.role === "button" ? "button" : t.role}`;
  if (t.text) return `the text '${t.text}'`;
  if (t.label) return `the '${t.label}' field`;
  if (t.placeholder) return `the '${t.placeholder}' box`;
  if (t.css) return `the element ${t.css}`;
  return JSON.stringify(t);
}

/** role+name > text > label > placeholder > css (css logs a warning). */
export function locate(page: Page, t: any, log: (l: string) => void): Locator {
  let loc: Locator;
  if (typeof t === "string") loc = page.getByText(t, { exact: true });
  else if (t.role) loc = page.getByRole(t.role, { name: t.name, exact: t.exact ?? true });
  else if (t.text) loc = page.getByText(t.text, { exact: t.exact ?? true });
  else if (t.label) loc = page.getByLabel(t.label, { exact: t.exact ?? true });
  else if (t.placeholder) loc = page.getByPlaceholder(t.placeholder, { exact: t.exact ?? false });
  else if (t.css) { log(`WARNING: using raw CSS selector ${t.css} (fragile; prefer role+name)`); loc = page.locator(t.css); }
  else throw new ActionError(`Don't know how to find ${JSON.stringify(t)}`);
  if (t.within) loc = locate(page, t.within, log).locator(loc);
  // Pages often hold hidden copies (e.g. a phone layout); only count what's on screen.
  loc = loc.filter({ visible: true });
  return t.nth != null ? loc.nth(t.nth) : loc.first();
}

async function pageName(page: Page) {
  const title = (await page.title().catch(() => "")) || "";
  const h1 = await page.locator("h1, h2").first().innerText({ timeout: 500 }).catch(() => "");
  return (h1 || title || new URL(page.url()).pathname).trim().slice(0, 60);
}

async function find(ctx: RunCtx, t: any): Promise<Locator> {
  const loc = locate(ctx.page, t, ctx.log);
  try {
    await loc.waitFor({ state: "visible", timeout: t.timeout ? t.timeout * 1000 : FIND_TIMEOUT });
    return loc;
  } catch {
    const where = await pageName(ctx.page);
    const shot = await ctx.failShot(`not-found`);
    throw new ActionError(`Couldn't find ${describe(t)} on the ${where} screen within ${t.timeout ?? FIND_TIMEOUT / 1000} s. Screenshot saved: ${shot}`);
  }
}

/** Move the mouse onto the target. If the page shifted meanwhile (a row was added above it), aim again. */
async function moveTo(ctx: RunCtx, loc: Locator) {
  let box = await moveOnce(ctx, loc);
  for (let i = 0; i < 3; i++) {
    const now = await loc.boundingBox();
    if (!now || (Math.abs(now.x - box.x) < 4 && Math.abs(now.y - box.y) < 4)) break;
    box = await moveOnce(ctx, loc);
  }
  return box;
}

async function moveOnce(ctx: RunCtx, loc: Locator) {
  await loc.scrollIntoViewIfNeeded().catch(() => {});
  const box = await loc.boundingBox();
  if (!box) throw new ActionError("Target has no position on screen");
  const tx = box.x + box.width * rand(0.4, 0.6), ty = box.y + box.height * rand(0.4, 0.6);
  if (ctx.fast) { await ctx.page.mouse.move(tx, ty); return box; }
  const from = await ctx.page.evaluate(() => (window as any).__bp?.pos() ?? { x: 960, y: 540 });
  const dist = Math.hypot(tx - from.x, ty - from.y);
  const ms = Math.min(700, Math.max(400, 300 + dist * 0.35));
  const steps = Math.round(ms / 16);
  // slight arc so it doesn't look robotic
  const bend = rand(-0.08, 0.08) * dist;
  const nx = -(ty - from.y) / (dist || 1), ny = (tx - from.x) / (dist || 1);
  for (let i = 1; i <= steps; i++) {
    const u = ease(i / steps), arc = Math.sin(Math.PI * u) * bend;
    await ctx.page.mouse.move(from.x + (tx - from.x) * u + nx * arc, from.y + (ty - from.y) * u + ny * arc);
    await sleep(16);
  }
  return box;
}

async function settle(ctx: RunCtx, navigated = true) {
  await ctx.page.waitForLoadState("domcontentloaded").catch(() => {});
  // A click that stays on the same page (opening a pop-up, ticking a box) only gets a short wait:
  // the next action already waits for its own target to appear.
  await ctx.page.waitForLoadState("networkidle", { timeout: navigated ? 4000 : 1000 }).catch(() => {});
  await sleep(ctx.fast ? 100 : 300);
}

export async function runAction(ctx: RunCtx, a: Action) {
  const { verb, arg } = parseAction(a);
  const { page } = ctx;
  const urlBefore = page.url();
  switch (verb) {
    case "goto": {
      let to = String(arg);
      if (to.includes("{project}")) {
        // {project} = the project that's open now. Moves inside the app (like its own tabs do), so there's no white reload flash.
        // Right after "Submit" the app is still saving; wait for the project to open.
        await page.waitForURL(/\/project\/[A-Za-z0-9]{15,}/, { timeout: FIND_TIMEOUT }).catch(() => {});
        const id = page.url().match(/\/project\/([A-Za-z0-9]{15,})/)?.[1];
        if (!id) throw new ActionError(`goto ${arg}: no project is open (the page is ${new URL(page.url()).pathname})`);
        to = to.replaceAll("{project}", id);
        const moved = await page.evaluate(u => { const r = (window as any).next?.router; if (!r) return false; r.push(u); return true; }, to);
        if (moved) { await page.waitForURL(u => u.pathname === to.split("?")[0], { timeout: FIND_TIMEOUT }); break; }
      }
      const url = /^https?:/.test(to) ? to : ctx.baseUrl + (to.startsWith("/") ? to : "/" + to);
      await page.goto(url, { waitUntil: "domcontentloaded" });
      break;
    }
    case "click": {
      // until: a target that the click should bring up (e.g. a pop-up). If it hasn't shown after
      // `wait` seconds, click again (up to `tries` clicks): some BidPak buttons drop a click while the page re-renders.
      const { until, tries = 3, wait = 10, ...target } = arg;
      for (let i = 1; ; i++) {
        const loc = await find(ctx, target);
        const toggle = target.role === "switch" || target.role === "checkbox";
        const before = toggle ? await loc.getAttribute("aria-checked").catch(() => null) : null;
        await moveTo(ctx, loc);
        if (!ctx.fast) await sleep(rand(90, 160));
        await page.mouse.down(); await sleep(ctx.fast ? 10 : 70); await page.mouse.up();
        if (toggle) {
          // Some BidPak switches ignore a mouse press at their position; if it didn't flip, click the element itself.
          await sleep(600);
          const after = await loc.getAttribute("aria-checked").catch(() => null);
          if (after === before) { ctx.log(`  note: ${describe(target)} didn't change, clicking it directly`); await loc.click(); }
        }
        if (!until) break;
        const shown = await locate(page, until, ctx.log).waitFor({ state: "visible", timeout: wait * 1000 }).then(() => true, () => false);
        if (shown) break;
        if (i >= tries) throw new ActionError(`Clicked ${describe(target)} ${tries} times but ${describe(until)} never showed up`);
        ctx.log(`  note: ${describe(until)} didn't show up after ${wait} s, clicking again`);
      }
      break;
    }
    case "hover": {
      await moveTo(ctx, await find(ctx, arg));
      if (!ctx.fast) await sleep(500);
      break;
    }
    case "fill": {
      const { value, instant, ...target } = arg; // instant: true pastes the text in one go instead of typing it
      if (value == null) throw new ActionError(`fill needs a value (${JSON.stringify(arg)})`);
      const loc = await find(ctx, target);
      await moveTo(ctx, loc);
      await loc.click();
      await loc.fill("");
      if (ctx.fast || instant) await loc.fill(String(value));
      else {
        await sleep(150); // let the app re-render after clearing, or the first key can be lost
        for (const ch of String(value)) { await page.keyboard.type(ch); await sleep(rand(25, 40)); }
      }
      // Safety net: if a keystroke was dropped, set the exact text.
      if ((await loc.inputValue().catch(() => String(value))) !== String(value)) {
        ctx.log(`  note: typed text didn't match, setting it directly`);
        await loc.fill(String(value));
      }
      break;
    }
    case "select": {
      const { value, ...target } = arg;
      const loc = await find(ctx, target);
      await moveTo(ctx, loc);
      const tag = await loc.evaluate(el => el.tagName.toLowerCase());
      if (tag === "select") {
        await loc.selectOption({ label: String(value) }).catch(() => loc.selectOption(String(value)));
      } else {
        // Custom dropdown: open it, then click the option.
        await loc.click();
        await sleep(ctx.fast ? 100 : 350);
        const opt = await find(ctx, { role: "option", name: String(value) }).catch(() => find(ctx, { text: String(value) }));
        await moveTo(ctx, opt);
        await opt.click();
      }
      break;
    }
    case "highlight": {
      const { ms = 1500, ...target } = arg;
      const loc = await find(ctx, target);
      await loc.scrollIntoViewIfNeeded().catch(() => {});
      // Wait until the target stops moving (scrolling dialogs), so the box lands on it.
      let box = await loc.boundingBox();
      for (let i = 0; i < 10; i++) {
        await sleep(60);
        const b2 = await loc.boundingBox();
        if (box && b2 && Math.abs(b2.y - box.y) < 1 && Math.abs(b2.x - box.x) < 1) break;
        box = b2;
      }
      if (box) await page.evaluate(([b, m]) => (window as any).__bp?.highlight(b, m), [box, ms] as const);
      if (!ctx.fast) await sleep(ms + 250);
      break;
    }
    case "scroll_to": {
      const loc = await find(ctx, arg);
      await loc.evaluate(el => el.scrollIntoView({ behavior: "smooth", block: "center" }));
      await sleep(ctx.fast ? 100 : 700);
      break;
    }
    case "press":
      await page.keyboard.press(String(arg));
      break;
    case "wait":
      if (!ctx.fast) await sleep(Number(arg) * 1000);
      break;
    case "zoom": {
      let rect: Rect;
      if (arg && typeof arg.w === "number") rect = arg;
      else {
        const box = await (await find(ctx, arg)).boundingBox();
        if (!box) throw new ActionError(`zoom target ${describe(arg)} has no position`);
        const pad = 40;
        rect = { x: box.x - pad, y: box.y - pad, w: box.width + 2 * pad, h: box.height + 2 * pad };
      }
      ctx.onZoom?.(rect);
      break;
    }
  }
  const navigated = page.url() !== urlBefore || verb === "goto";
  if (navigated || verb === "click") await settle(ctx, navigated);
}
