// One place that starts the browser. Set BIDPAK_BROWSER=chrome to use the installed Google Chrome
// (e.g. on a Mac where Playwright's own Chromium isn't downloaded).
import { chromium, LaunchOptions } from "playwright";

export function launchBrowser(opts: LaunchOptions = {}) {
  const channel = process.env.BIDPAK_BROWSER;
  return chromium.launch(channel ? { ...opts, channel } : opts);
}
