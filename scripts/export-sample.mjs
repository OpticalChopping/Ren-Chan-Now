#!/usr/bin/env node
/* Generate the clean demo export for docs/validation:
 *   samples/rain-letter-renpy.zip  +  extracted samples/rain-letter-renpy/
 * Requires the built app served at http://127.0.0.1:4173/ and local Chrome.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import JSZip from 'jszip';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SAMPLES = path.join(ROOT, 'samples');
fs.mkdirSync(SAMPLES, { recursive: true });
const zipPath = path.join(SAMPLES, 'rain-letter-renpy.zip');
const extractDir = path.join(SAMPLES, 'rain-letter-renpy');

const chrome = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((p) => p && fs.existsSync(p));
if (!chrome) throw new Error('Chrome not found; set CHROME_PATH');

const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, acceptDownloads: true });
const page = await context.newPage();
const url = process.env.E2E_BASE_URL || 'http://127.0.0.1:4173/';
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForSelector('.stage-workspace', { timeout: 15000 });
await page.waitForTimeout(700);
await page.locator('.topbar-export').click();
await page.waitForTimeout(300);
const dlPromise = page.waitForEvent('download', { timeout: 60000 });
await page.getByRole('button', { name: /导出 Ren'Py 工程 ZIP/ }).click();
const dl = await dlPromise;
await dl.saveAs(zipPath);
await browser.close();

// Extract for quick inspection
if (fs.existsSync(extractDir)) fs.rmSync(extractDir, { recursive: true, force: true });
const zip = await JSZip.loadAsync(fs.readFileSync(zipPath));
const root = Object.keys(zip.files).find((n) => zip.files[n].dir) || '';
for (const [name, entry] of Object.entries(zip.files)) {
  if (entry.dir) continue;
  const rel = name.slice(root.length);
  const out = path.join(extractDir, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, await entry.async('nodebuffer'));
}
console.log(`Exported ${path.relative(ROOT, zipPath)} (${(fs.statSync(zipPath).size / 1024 / 1024).toFixed(2)} MB) and extracted to ${path.relative(ROOT, extractDir)}`);
