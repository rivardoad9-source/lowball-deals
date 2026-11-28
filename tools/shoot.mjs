// Takes Lowball's screenshots in a headless local Edge or Chrome over the DevTools protocol (Node 22+, no packages).
// Serve the site first (`node serve.ts --port 8097`). Each entry of shots.json names a file, a hash path and a viewport;
// a view narrower than 600px is emulated as a touch phone so the real phone layout renders. A shot may list `clicks`
// (CSS selectors clicked in order before the capture), e.g. to open the phone filter panel.
//   node tools/shoot.mjs [--browser <path>] [--port 8097] [--only <file>]
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const browser = opt('--browser', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe');
const sitePort = opt('--port', '8097');
const only = opt('--only', null);
const debugPort = 9341;
const shots = JSON.parse(readFileSync(new URL('../shots.json', import.meta.url), 'utf8')).filter((s) => !only || s.file === only);

const proc = spawn(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${debugPort}`,
  `--user-data-dir=${mkdtempSync(join(tmpdir(), 'lowball-shoot-'))}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function pageSocket() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* browser still starting */ }
    await sleep(200);
  }
  throw new Error('browser did not start');
}

const ws = new WebSocket(await pageSocket());
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0;
const waiting = new Map();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); }
});
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++seq;
  waiting.set(id, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
  ws.send(JSON.stringify({ id, method, params }));
});

for (const s of shots) {
  const { width, height } = s.viewport;
  const phone = width < 600;
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: phone });
  await send('Emulation.setTouchEmulationEnabled', { enabled: phone });
  await send('Page.navigate', { url: `http://localhost:${sitePort}/${s.path}` });
  await sleep(1200);
  for (const sel of s.clicks ?? []) {
    await send('Runtime.evaluate', { expression: `document.querySelector(${JSON.stringify(sel)})?.click()` });
    await sleep(300);
  }
  const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: s.quality ?? 84, clip: { x: 0, y: 0, width, height, scale: 1 } });
  writeFileSync(new URL(`../screenshots/${s.file}`, import.meta.url), Buffer.from(data, 'base64'));
  console.log(`screenshots/${s.file}  ${width}x${height}  ${Math.round((data.length * 3) / 4 / 1024)} KiB`);
}
ws.close();
proc.kill();
