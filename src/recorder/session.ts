// Logs in once and saves the session so recordings start already signed in.
import fs from "node:fs";
import path from "node:path";
import { chromium, Browser, Page } from "playwright";
import { authFile, VIEW, env, baseUrl } from "./config.js";
import { ROOT } from "../lib/episode.js";
import { launchBrowser } from "../lib/browser.js";

async function onLoginScreen(page: Page) {
  return (await page.locator('input[type="password"]').count()) > 0;
}

export async function login(browser: Browser) {
  const { url, email, password } = env();
  const ctx = await browser.newContext({ viewport: VIEW });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  if (await onLoginScreen(page)) {
    const emailBox = page.getByLabel(/e-?mail|user/i).or(page.locator('input[type="email"], input[name*="email" i], input[autocomplete="username"]')).first();
    await emailBox.fill(email);
    await page.locator('input[type="password"]').first().fill(password);
    // Exact names first, so "Continue with Google" is never picked.
    let submit = page.getByRole("button", { name: /^(continue|log ?in|sign ?in|submit)$/i }).first();
    if (!(await submit.count())) submit = page.getByRole("button", { name: /log ?in|sign ?in|continue|submit/i }).first();
    if (await submit.count()) await submit.click(); else await page.keyboard.press("Enter");
    try {
      await page.waitForFunction(() => !document.querySelector('input[type="password"]'), null, { timeout: 20000 });
    } catch {
      const shot = path.join(ROOT, "discover", "login-failed.png");
      fs.mkdirSync(path.dirname(shot), { recursive: true });
      await page.screenshot({ path: shot });
      await ctx.close();
      throw new Error(`Login didn't work: still on the sign-in screen after 20 s. Check BIDPAK_EMAIL / BIDPAK_PASSWORD in .env. Screenshot: ${shot}`);
    }
    await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  }
  fs.mkdirSync(path.dirname(authFile()), { recursive: true });
  await ctx.storageState({ path: authFile() });
  await ctx.close();
  console.log("Signed in; session saved.");
}

/**
 * Sign in by hand (for Google sign-in): opens a visible Chrome window, the person signs in,
 * and the session is saved. Run on your own computer: `npm run login:google`.
 */
export async function manualLogin() {
  const url = baseUrl();
  const host = new URL(url).host;
  // Real Chrome without the "controlled by automation" flag, so Google allows the sign-in.
  const opts = { headless: false, viewport: VIEW, ignoreDefaultArgs: ["--enable-automation"], args: ["--disable-blink-features=AutomationControlled"] };
  const browser = await chromium.launch({ ...opts, channel: "chrome" }).catch(() => chromium.launch(opts));
  const ctx = await browser.newContext({ viewport: VIEW });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "domcontentloaded" });
  console.log(`A browser window is open. Sign in to ${host} there (Continue with Google is fine). Waiting up to 5 minutes…`);
  const deadline = Date.now() + 5 * 60_000;
  for (;;) {
    const onSite = page.url().includes(host) && !(await onLoginScreen(page).catch(() => true));
    if (onSite) break;
    if (Date.now() > deadline) { await browser.close(); throw new Error("Sign-in wasn't finished within 5 minutes. Run it again."); }
    await page.waitForTimeout(1000);
  }
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  fs.mkdirSync(path.dirname(authFile()), { recursive: true });
  await ctx.storageState({ path: authFile() });
  await browser.close();
  console.log("Signed in; session saved. You can record now.");
}

/** Make sure a saved session exists and still works; logs in again if not. */
export async function ensureSession(browser: Browser) {
  if (fs.existsSync(authFile())) {
    const ctx = await browser.newContext({ viewport: VIEW, storageState: authFile() });
    const page = await ctx.newPage();
    await page.goto(baseUrl(), { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
    const expired = await onLoginScreen(page);
    await ctx.close();
    if (!expired) return;
    console.log("Saved session expired; signing in again…");
  }
  if (!process.env.BIDPAK_PASSWORD) throw new Error("No saved sign-in for this site and no BIDPAK_PASSWORD. For a Google account, run `npm run login:google` first.");
  await login(browser);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes("--google")) {
    try { await manualLogin(); } catch (e: any) { console.error(e.message); process.exitCode = 1; }
  } else {
  const browser = await launchBrowser();
  try { await login(browser); } catch (e: any) { console.error(e.message); process.exitCode = 1; } finally { await browser.close(); }
  }
}
