// Shared Playwright helpers: serves dist/, opens a page, records console problems.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = createRequire('/usr/lib/node_modules/')('playwright'); }
export async function open(url = '', { w = 1280, h = 720 } = {}) {
  const port = 4300 + (process.pid % 500);
  const srv = spawn('node', ['node_modules/vite/bin/vite.js', 'preview', '--port', String(port), '--strictPort'], { stdio: 'pipe' });
  await new Promise((ok, no) => { srv.stdout.on('data', (d) => String(d).includes('Local') && ok()); srv.on('exit', no); setTimeout(no, 15000); });
  const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const problems = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|GL Driver Message/i.test(m.text())) problems.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => problems.push('requestfailed: ' + r.url()));
  await page.goto(`http://localhost:${port}/${url}`);
  mkdirSync('shots', { recursive: true });
  return { page, problems, shot: (n) => page.screenshot({ path: `shots/${n}.png` }), close: async () => { await browser.close(); srv.kill(); } };
}
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
