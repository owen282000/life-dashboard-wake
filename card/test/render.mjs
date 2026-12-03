// Serves the repository over a throwaway local port and drives headless Chrome: runs the
// in-browser checks, then writes the screenshots. Usage: node test/render.mjs [outdir]
import { execFile } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const card = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const root = resolve(card, "..");
const outDir = resolve(process.argv[2] || join(card, "screenshots"));
const galleryDir = join(card, "test/out");
const chrome =
  process.env.CHROME_BIN || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
mkdirSync(outDir, { recursive: true });
mkdirSync(galleryDir, { recursive: true });

const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".png": "image/png" };
const server = createServer((request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, "http://x").pathname)).replace(/^\/+/, "");
  const file = join(root, path);
  if (!file.startsWith(root) || !existsSync(file)) {
    response.writeHead(404);
    response.end();
    return;
  }
  response.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" });
  createReadStream(file).pipe(response);
});

await new Promise((done) => server.listen(0, "127.0.0.1", done));
const base = `http://127.0.0.1:${server.address().port}/card/test/harness.html`;

// A phone is a frame of 360 by 780 inside the page, since headless Chrome has no window under
// 500px. A shot without a height is as tall as its page. Heroes go to docs/.
const nl = "&lang=nl";
const phone = "frame=360x780&";
const docs = resolve(root, "docs");
const shots = [
  // The small card in every state, the tile, and two side by side.
  ["states-light", "?theme=light&sheet=states", 760],
  ["states-dark", "?theme=dark&sheet=states", 760],
  ["states-dutch-light", `?theme=light&sheet=states${nl}`, 760],
  ["states-dutch-dark", `?theme=dark&sheet=states${nl}`, 760],
  // On a phone: the dashboard, the sheet, a day, and the morning.
  ["phone-dashboard-light", `?${phone}theme=light&dash=phone`, 360, 780],
  ["phone-dashboard-dutch-dark", `?${phone}theme=dark&dash=phone${nl}`, 360, 780],
  ["phone-schedule-light", `?${phone}theme=light&dash=phone&open=1`, 360, 780],
  ["phone-schedule-dutch-dark", `?${phone}theme=dark&dash=phone&open=1${nl}`, 360, 780],
  ["phone-day-dark", `?${phone}theme=dark&dash=phone&date=2026-12-04`, 360, 780],
  ["phone-day-dutch-light", `?${phone}theme=light&dash=phone&date=2026-12-07&cfg={%22presets%22:[{%22name%22:%22Vroeg%22,%22time%22:%2205:45%22},{%22name%22:%22Laat%22,%22time%22:%2213:00%22}]}${nl}`, 360, 780],
  ["phone-morning-dark", `?${phone}theme=dark&dash=phone&scenario=ramping`, 360, 780],
  ["phone-morning-dutch-light", `?${phone}theme=light&dash=phone&scenario=ramping${nl}`, 360, 780],
  // On a computer: the dashboard and the dialog.
  ["desktop-dashboard-light", "?theme=light&dash=desktop", 1280, 800],
  ["desktop-schedule-dark", "?theme=dark&dash=desktop&open=1", 1280, 800],
  ["desktop-day-dutch-light", `?theme=light&dash=desktop&date=2026-12-04${nl}`, 1280, 800],
  // 200% text, as a phone with large text gives it.
  ["text-200-small-light", "?frame=360x900&theme=light&one=small,smallramping,tile&width=344&pad=8&text=2", 360, 900],
  ["text-200-small-dutch-dark", `?frame=360x900&theme=dark&one=small,smallskipped,smalloff&width=344&pad=8&text=2${nl}`, 360, 900],
  ["text-200-schedule-light", `?${phone}theme=light&dash=phone&open=1&text=2`, 360, 780],
  // The whole schedule on the dashboard, display: full.
  ["full-light", "?theme=light&one=week", 408],
  ["full-dutch-dark", `?theme=dark&one=presets&open=4${nl}`, 408],
  ["full-ramping-dark", "?theme=dark&one=ramping", 408],
  ["rtl-arabic", "?theme=dark&one=small,week&dir=rtl&lang=ar", 408],
  ["japanese", "?theme=light&one=smallramping,small&lang=ja", 408],
  ["ha-dark", "?theme=ha-dark&one=small,tile", 408],
  // The settings of the alarm: in the sheet of the schedule, and in the editor of the card.
  ["settings-light", "?theme=light&settings=sheet", 444],
  ["settings-dark", "?theme=dark&settings=sheet&custom=1", 444],
  ["settings-dutch-light", `?theme=light&settings=sheet&filled=1&folded=1${nl}`, 444],
  ["settings-dutch-dark", `?theme=dark&settings=sheet&custom=1${nl}`, 444],
  ["settings-all-dutch-dark", `?theme=dark&settings=sheet&filled=1&groups=all${nl}`, 444],
  ["settings-purple-dutch-light", `?theme=purple&settings=sheet&filled=1&groups=when,test&pick=gentle${nl}`, 444],
  ["settings-editor-light", "?theme=light&settings=editor", 512],
  ["settings-editor-dutch-light", `?theme=light&settings=editor${nl}`, 512],
  // The README.
  ["readme-hero", "?theme=dark&hero=desktop", 900, 742, docs],
  ["readme-hero-light", "?theme=light&hero=desktop", 900, 742, docs],
  ["readme-hero-phone", "?frame=408x701&theme=dark&hero=phone", 408, 701, docs],
  ["readme-hero-phone-light", "?frame=408x701&theme=light&hero=phone", 408, 701, docs],
  // Every sample side by side, for a look across all of them; too large to keep in the repository.
  ["gallery-light", "?theme=light", 880, 12000, galleryDir],
  ["gallery-dark", "?theme=dark", 880, 12000, galleryDir],
];

// A profile of its own, and no keychain: Chrome must never ask for the login password.
const profile = mkdtempSync(join(tmpdir(), "wake-card-chrome-"));
const flags = ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--virtual-time-budget=6000",
  "--use-mock-keychain", "--password-store=basic", "--no-first-run", `--user-data-dir=${profile}`];
const only = process.env.SHOTS ? process.env.SHOTS.split(",") : null;
// CHECKS=only runs the browser checks and writes no screenshot.
const checksOnly = process.env.CHECKS === "only";
let failed = 0;
try {
  for (const theme of only ? [] : ["light", "dark"]) {
    // The checks wait out the three seconds of a confirm button, so they get more virtual time.
    const { stdout } = await run(chrome, [...flags, "--virtual-time-budget=30000", "--dump-dom", `${base}?theme=${theme}&check=1`], {
      maxBuffer: 64 * 1024 * 1024,
    });
    const text = /<pre id="results">([\s\S]*?)<\/pre>/.exec(stdout)?.[1] ?? "NO RESULTS";
    const decoded = text.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
    console.log(`--- browser checks, ${theme} theme ---`);
    console.log(decoded);
    failed += decoded === "NO RESULTS" ? 1 : (decoded.match(/^FAIL/gm) || []).length;
  }
  for (const [name, query, width, fixed, dir = outDir] of shots) {
    if (checksOnly || (only && !only.includes(name))) continue;
    const path = join(dir, `${name}.png`);
    let height = fixed;
    if (!height) {
      const { stdout } = await run(chrome, [...flags, "--dump-dom", `${base}${query}`], { maxBuffer: 64 * 1024 * 1024 });
      height = Number(/data-height="(\d+)"/.exec(stdout)?.[1]) || 900;
    }
    await run(chrome, [
      ...flags,
      "--force-device-scale-factor=2",
      `--screenshot=${path}`,
      `--window-size=${width},${height}`,
      `${base}${query}`,
    ]);
    console.log("wrote", path);
  }
} finally {
  server.close();
  rmSync(profile, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
