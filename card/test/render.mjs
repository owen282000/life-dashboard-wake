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

// Phone width is a 360px card with the harness's 24px around it. A shot without a height is
// as tall as its page.
const shots = [
  ["week-light", "?theme=light&one=week", 408],
  ["week-dark", "?theme=dark&one=week", 408],
  ["day-panel-light", "?theme=light&one=week&open=1", 408],
  ["day-panel-dark", "?theme=dark&one=week&open=1", 408],
  ["ramping-light", "?theme=light&one=ramping", 408],
  ["ramping-dark", "?theme=dark&one=ramping", 408],
  ["snoozed-dark", "?theme=dark&one=snoozed", 408],
  ["vacation-light", "?theme=light&one=vacation&holiday=1", 408],
  ["vacation-dark", "?theme=dark&one=vacation", 408],
  ["sunrise-dark", "?theme=dark&one=sunrise", 408],
  ["off-light", "?theme=light&one=off", 408],
  ["dutch-light", "?theme=light&one=week&lang=nl&open=1", 408],
  ["dutch-dark", "?theme=dark&one=week&lang=nl", 408],
  ["twelve-hour", "?theme=light&one=week&lang=en-US&open=1", 408],
  ["rtl-arabic", "?theme=dark&one=week&dir=rtl&lang=ar&open=1", 408],
  ["japanese", "?theme=light&one=ramping&lang=ja", 408],
  ["narrow-240", "?theme=light&one=week&width=240&open=1", 288],
  ["ha-dark", "?theme=ha-dark&one=week", 408],
  // Every sample side by side, for a look across all of them; too large to keep in the repository.
  ["gallery-light", "?theme=light", 880, 7400, galleryDir],
  ["gallery-dark", "?theme=dark", 880, 7400, galleryDir],
];

// A profile of its own, and no keychain: Chrome must never ask for the login password.
const profile = mkdtempSync(join(tmpdir(), "wake-card-chrome-"));
const flags = ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--virtual-time-budget=6000",
  "--use-mock-keychain", "--password-store=basic", "--no-first-run", `--user-data-dir=${profile}`];
const only = process.env.SHOTS ? process.env.SHOTS.split(",") : null;
let failed = 0;
try {
  for (const theme of only ? [] : ["light", "dark"]) {
    const { stdout } = await run(chrome, [...flags, "--dump-dom", `${base}?theme=${theme}&check=1`], {
      maxBuffer: 64 * 1024 * 1024,
    });
    const text = /<pre id="results">([\s\S]*?)<\/pre>/.exec(stdout)?.[1] ?? "NO RESULTS";
    const decoded = text.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
    console.log(`--- browser checks, ${theme} theme ---`);
    console.log(decoded);
    failed += decoded === "NO RESULTS" ? 1 : (decoded.match(/^FAIL/gm) || []).length;
  }
  for (const [name, query, width, fixed, dir = outDir] of shots) {
    if (only && !only.includes(name)) continue;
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
