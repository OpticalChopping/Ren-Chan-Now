#!/usr/bin/env node
/* End-to-end smoke test for Ren'Py StageLab.
 * Prerequisites:
 *   1) Production build served at E2E_BASE_URL (default http://127.0.0.1:4173/)
 *   2) Chrome/Chromium installed; set CHROME_PATH if it is not auto-detected.
 * Run: npm run e2e
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SHOTS = path.join(ROOT, 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });

const BASE_URL = process.env.E2E_BASE_URL || 'http://127.0.0.1:4173/';
const candidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);
const executablePath = candidates.find((p) => fs.existsSync(p));
assert.ok(executablePath, 'Chrome/Chromium not found. Set CHROME_PATH.');

const browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const context = await browser.newContext({
  viewport: { width: 1600, height: 1000 },
  deviceScaleFactor: 1,
  acceptDownloads: true,
});
const page = await context.newPage();
const pageErrors = [];
const consoleErrors = [];
page.on('pageerror', (e) => pageErrors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text());
});

let passed = 0;
async function step(name, fn) {
  const started = Date.now();
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name} (${Date.now() - started}ms)`);
  } catch (err) {
    console.error(`  ✗ ${name}`);
    throw err;
  }
}

async function shot(name) {
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
}

async function nav(label) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  await page.locator('.nav-tab').filter({ hasText: new RegExp(`^\\s*${escaped}(\\s|\\d|$)`) }).click();
  await page.waitForTimeout(350);
}

async function seekRuler(seconds, pps = 24) {
  const ruler = await page.locator('.tl-ruler').boundingBox();
  assert.ok(ruler, 'timeline ruler visible');
  await page.mouse.click(ruler.x + seconds * pps, ruler.y + 14);
  await page.waitForTimeout(200);
}

async function confirmDanger() {
  await page.locator('.confirm-actions .btn-danger').click();
  await page.waitForTimeout(300);
}

async function setNativeColor(locator, value) {
  await locator.evaluate((el, next) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(el, next);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
  await locator.blur();
}

async function readCodeUntil(predicate, maxPages = 8) {
  let text = '';
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+Home');
  await page.waitForTimeout(150);
  for (let i = 0; i < maxPages; i++) {
    text += '\n' + (await page.locator('.cm-content').innerText());
    if (predicate(text)) return text;
    await page.locator('.cm-content').click();
    await page.keyboard.press('PageDown');
    await page.waitForTimeout(250);
  }
  return text;
}

async function readFullCode() {
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Control+C');
  await page.waitForTimeout(150);
  return await page.evaluate(() => navigator.clipboard.readText());
}

console.log('Ren\'Py StageLab E2E');
await page.goto(BASE_URL, { waitUntil: 'networkidle' });
await page.waitForSelector('.stage-workspace', { timeout: 15000 });
await page.waitForTimeout(700);

await step('首屏加载演示工程与四个舞台', async () => {
  assert.equal(await page.title(), "Ren'Py StageLab · 可视化舞台编辑器");
  assert.equal(await page.locator('.stage-row').count(), 4);
  assert.match(await page.locator('.preview-stage-name').innerText(), /序章 · 黄昏教室/);
  assert.equal(await page.locator('.timeline-foot b').first().innerText(), '15');
  await shot('01-stage-editor');
});

await step('悬停按钮显示对应的自定义 Tooltip，移开后收起', async () => {
  const trigger = page.locator('.preview-controls .icon-btn[aria-label^="调试 HUD"]');
  await trigger.hover();
  const tip = page.locator('.app-tooltip');
  await tip.waitFor({ state: 'visible', timeout: 3000 });
  assert.match(await tip.innerText(), /调试 HUD：显示活动 Cue、下一 Cue 与变量快照/);
  const tb = await tip.boundingBox();
  assert.ok(tb && tb.x >= 6 && tb.y >= 6 && tb.x + tb.width <= 1600 && tb.y + tb.height <= 1000, 'tooltip stays inside viewport');
  await shot('01b-tooltip');
  await page.mouse.move(620, 990);
  await page.waitForTimeout(500);
  assert.equal(await page.locator('.app-tooltip').count(), 0, 'tooltip hides after leaving the trigger');
});

await step('调试 HUD 打开且不遮挡舞台（显示在舞台预览上方）', async () => {
  await page.locator('.preview-controls .icon-btn[aria-label^="调试 HUD"]').click();
  await page.waitForTimeout(250);
  await page.locator('.debug-hud').waitFor({ state: 'visible' });
  const hud = await page.locator('.debug-hud').boundingBox();
  const viewport = await page.locator('.preview-viewport').boundingBox();
  assert.ok(hud && viewport && hud.y + hud.height <= viewport.y + 2, 'debug HUD should sit above the preview viewport, not cover the stage');
});

await step('NVL 段落可在普通 ADV 舞台中预览', async () => {
  await seekRuler(15.5);
  await page.locator('.nvl-overlay').waitFor({ state: 'visible' });
  assert.equal(await page.locator('.nvl-line').count(), 2, 'NVL lines reveal progressively');
  assert.match(await page.locator('.nvl-title').innerText(), /旧校舍 · 雨还没停/);
  await shot('02-nvl-mixed-preview');
  await seekRuler(19.5);
  assert.equal(await page.locator('.nvl-line').count(), 3, 'all NVL lines visible near page end');
});

await step('分支选择在播放头处展示，点击选项可跳转并携带变量', async () => {
  await seekRuler(24);
  await page.locator('.choice-option').first().waitFor({ state: 'visible' });
  const options = await page.locator('.choice-option').allInnerTexts();
  assert.ok(options.some((t) => t.includes('和明里一起上天台')));
  assert.ok(options.some((t) => t.includes('去旧校舍找雫')));
  await shot('03-choice-branch-preview');
  await page.locator('.choice-option').first().click();
  await page.waitForTimeout(1500);
  assert.match(await page.locator('.preview-stage-name').innerText(), /天台 · 月与夜风/);
  const varsText = await page.locator('.debug-vars').innerText();
  assert.match(varsText, /route_akari = True/);
  assert.match(varsText, /affection_akari = 5/);
  await page.locator('.preview-controls .play-button').click(); // pause
  await shot('04-stage-after-choice-jump');
});

await step('画布拖拽立绘调整位置，撤销可还原', async () => {
  await page.locator('.stage-row').first().click();
  await page.waitForTimeout(250);
  await seekRuler(6.6);
  const sprite = page.locator('img.stage-element[alt="明里 · 微笑"]');
  await sprite.waitFor({ state: 'visible' });
  const box = await sprite.boundingBox();
  assert.ok(box);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 80, box.y + box.height / 2 + 18, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.inspector-title-main').innerText(), '立绘 / 叠加图');
  const after = await page.locator('.inspector .slider-value').first().innerText();
  assert.notEqual(after, '69%');
  await page.locator('.topbar .icon-btn[aria-label^="撤销"]').click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.inspector .slider-value').first().innerText(), '69%');
  await shot('05-sprite-selected-inspector');
});

await step('拖动选中框可见角的缩放手柄，缩放后撤销还原', async () => {
  const scaleBefore = await page.locator('.inspector .slider-value').nth(2).innerText();
  assert.equal(scaleBefore, '86%');
  const handle = page.locator('.selection-scale-handle');
  const hb = await handle.boundingBox();
  assert.ok(hb, 'scale handle visible (auto-selected corner inside the stage)');
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.mouse.down();
  await page.mouse.move(hb.x + hb.width / 2 + 34, hb.y + hb.height / 2 - 8, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(350);
  const scaleAfter = await page.locator('.inspector .slider-value').nth(2).innerText();
  assert.notEqual(scaleAfter, '86%');
  await page.locator('.topbar .icon-btn[aria-label^="撤销"]').click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.inspector .slider-value').nth(2).innerText(), '86%');
});

await step('时间轴拖动片段改起点、拖右缘改时长，撤销还原', async () => {
  await seekRuler(7.0);
  await page.locator('.tl-clip.is-dialogue').first().click();
  await page.waitForTimeout(200);
  const before = await page.locator('.inspector .input-affix .text-input').evaluateAll((els) => els.map((el) => el.value));
  assert.deepEqual(before, ['1.2', '1.9']);
  let box = await page.locator('.tl-clip.is-dialogue').first().boundingBox();
  assert.ok(box);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 48, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(350);
  let afterDrag = await page.locator('.inspector .input-affix .text-input').evaluateAll((els) => els.map((el) => el.value));
  assert.equal(afterDrag[0], '3.2');
  assert.equal(afterDrag[1], '1.9');
  const hb = await page.locator('.tl-clip.is-dialogue').first().locator('.tl-clip-handle').boundingBox();
  assert.ok(hb);
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.mouse.down();
  await page.mouse.move(hb.x + hb.width / 2 + 24, hb.y + hb.height / 2, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(350);
  const afterResize = await page.locator('.inspector .input-affix .text-input').evaluateAll((els) => els.map((el) => el.value));
  assert.equal(afterResize[0], '3.2');
  assert.equal(afterResize[1], '2.9');
  await page.locator('.topbar .icon-btn[aria-label^="撤销"]').click();
  await page.waitForTimeout(250);
  await page.locator('.topbar .icon-btn[aria-label^="撤销"]').click();
  await page.waitForTimeout(250);
  const restored = await page.locator('.inspector .input-affix .text-input').evaluateAll((els) => els.map((el) => el.value));
  assert.deepEqual(restored, ['1.2', '1.9']);
});

await step('时间轴插入 NVL 段落并用 Delete 删除（焦点在工具按钮后仍生效）', async () => {
  await page.locator('.tl-insert-nvl').click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.inspector-title-main').innerText(), 'NVL 段落');
  assert.equal(await page.locator('.tl-clip.is-nvl').count(), 2);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.tl-clip.is-nvl').count(), 1);
  assert.equal(await page.locator('.timeline-foot b').first().innerText(), '15');
});

await step('插入镜头特效并调整强度，代码预览同步，随后删除', async () => {
  await seekRuler(10.5);
  await page.locator('.tl-insert-effect').click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: '镜头震动', exact: true }).click();
  await page.waitForTimeout(250);
  const intensity = page.locator('.inspector .slider-field .slider').first();
  await intensity.evaluate((el) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(el, '0.75');
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.inspector .slider-value').first().innerText(), '75%');
  await page.locator('.code-details summary').click();
  await page.waitForTimeout(200);
  assert.match(await page.locator('.code-snippet').innerText(), /camera at fx_shake\(0\.5, 24\)/);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.tl-clip.is-effect').count(), 0);
});

await step('素材抽屉双击插入立绘，再从素材抽屉拖放到舞台', async () => {
  await page.locator('.sidebar-top .segmented-item').filter({ hasText: '素材' }).click();
  await page.waitForTimeout(250);
  const tray = page.locator('.asset-tray-item').filter({ hasText: '明里 · 平静' }).first();
  await tray.dblclick();
  await page.waitForTimeout(350);
  assert.equal(await page.locator('.timeline-foot b').first().innerText(), '16');
  assert.equal(await page.locator('.inspector-title-main').innerText(), '立绘 / 叠加图');
  await page.keyboard.press('Delete');
  await page.waitForTimeout(250);
  assert.equal(await page.locator('.timeline-foot b').first().innerText(), '15');

  // HTML5 drag & drop from asset tray to the preview stage
  const dragItem = page.locator('.asset-tray-item').filter({ hasText: '明里 · 微笑' }).first();
  const stageBox = await page.locator('.stage-frame').boundingBox();
  assert.ok(stageBox);
  const dt = await page.evaluateHandle(() => new DataTransfer());
  await dragItem.dispatchEvent('dragstart', { dataTransfer: dt });
  const dropX = stageBox.x + stageBox.width * 0.32;
  const dropY = stageBox.y + stageBox.height * 0.58;
  await page.locator('.preview-viewport').dispatchEvent('dragover', { dataTransfer: dt, clientX: dropX, clientY: dropY });
  await page.waitForTimeout(120);
  await page.locator('.preview-viewport').dispatchEvent('drop', { dataTransfer: dt, clientX: dropX, clientY: dropY });
  await page.waitForTimeout(450);
  assert.equal(await page.locator('.timeline-foot b').first().innerText(), '16');
  assert.equal(await page.locator('.inspector-title-main').innerText(), '立绘 / 叠加图');
  // 放置位置应接近释放点（X 明显小于默认 52%）
  const xLabel = await page.locator('.inspector .slider-value').first().innerText();
  assert.ok(parseInt(xLabel, 10) < 45, `dropped sprite x should follow drop point, got ${xLabel}`);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(250);
  await page.locator('.sidebar-top .segmented-item').filter({ hasText: '舞台' }).click();
  await seekRuler(8);
});

await step('路线图展示 4 个节点与 5 条边，端口拖拽连线与默认后继修改均可撤销', async () => {
  await nav('路线图');
  await page.waitForTimeout(600);
  assert.equal(await page.locator('.graph-node').count(), 4);
  assert.equal(await page.locator('.graph-edge').count(), 5);
  await shot('06-route-graph');

  // 从节点右侧端口拖到另一个节点，建立默认后继
  const outPort = page.locator('.graph-node').filter({ hasText: '晨光未央' }).locator('.node-port.out');
  const targetNode = page.locator('.graph-node').filter({ hasText: '序章 · 黄昏教室' });
  const a = await outPort.boundingBox();
  const b = await targetNode.boundingBox();
  assert.ok(a && b);
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
  await page.waitForTimeout(140);
  await page.mouse.up();
  await page.waitForTimeout(450);
  assert.equal(await page.locator('.graph-edge').count(), 6);
  assert.match(await page.locator('.toast-msg').innerText(), /已连接：尾声 · 晨光未央 → 序章 · 黄昏教室/);
  await page.locator('.topbar .icon-btn[aria-label^="撤销"]').click();
  await page.waitForTimeout(350);
  assert.equal(await page.locator('.graph-edge').count(), 5);

  await page.locator('.graph-node').filter({ hasText: '晨光未央' }).click();
  await page.waitForTimeout(250);
  const defaultNext = page.locator('.graph-side-block select').first();
  await defaultNext.selectOption('stage-classroom');
  await page.waitForTimeout(450);
  assert.equal(await page.locator('.graph-edge').count(), 6);
  await page.locator('.topbar .icon-btn[aria-label^="撤销"]').click();
  await page.waitForTimeout(350);
  assert.equal(await page.locator('.graph-edge').count(), 5);
  await page.getByRole('button', { name: /自动布局/ }).click();
  await page.waitForTimeout(500);
});

await step('素材库：选择素材、上传新 UI 图片并删除', async () => {
  await nav('素材库');
  assert.equal(await page.locator('.asset-card').count(), 20);
  await page.locator('.asset-card').first().click();
  await page.waitForTimeout(200);
  assert.match(await page.locator('.asset-detail-title').innerText(), /黄昏教室/);
  await shot('07-asset-library');
  await page.locator('.asset-upload-kind select').selectOption('ui');
  await page.locator('.asset-top input[type=file]').setInputFiles(path.join(ROOT, 'public/demo/ui/chapter_card.png'));
  await page.waitForFunction(() => document.querySelectorAll('.asset-card').length === 21, null, { timeout: 8000 });
  await page.waitForTimeout(250);
  const detail = await page.locator('.asset-detail-meta-grid').innerText();
  assert.match(detail, /ui\/chapter_card_2\.png/);
  await page.locator('.asset-detail-actions .btn-ghost.is-danger').click();
  await confirmDanger();
  await page.waitForFunction(() => document.querySelectorAll('.asset-card').length === 20, null, { timeout: 5000 });

  // 从素材详情插入当前舞台（切回舞台页）再删除
  await page.locator('.asset-card').filter({ hasText: '明里 · 平静' }).first().click();
  await page.waitForTimeout(250);
  const eventsBefore = 14; // 路线图步骤选中了「尾声 · 晨光未央」，它为当前舞台
  await page.locator('.asset-detail-actions .btn-primary').click();
  await page.waitForTimeout(500);
  assert.match(await page.locator('.nav-tab.is-active').innerText(), /舞台/);
  assert.equal(Number(await page.locator('.timeline-foot b').first().innerText()), eventsBefore + 1);
  assert.equal(await page.locator('.inspector-title-main').innerText(), '立绘 / 叠加图');
  await page.keyboard.press('Delete');
  await page.waitForTimeout(300);
  assert.equal(Number(await page.locator('.timeline-foot b').first().innerText()), eventsBefore);
});

await step('变量管理器：新建、重命名、删除变量并查看引用', async () => {
  await nav('变量');
  assert.equal(await page.locator('.variable-card').count(), 6);
  await page.getByRole('button', { name: /新建变量/ }).first().click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.variable-card').count(), 7);
  const nameInput = page.locator('.variable-detail .text-input.is-mono').first();
  await nameInput.fill('e2e_flag');
  await page.waitForTimeout(250);
  assert.ok((await page.locator('.variable-list').innerText()).includes('e2e_flag'));
  await shot('08-variable-manager');
  await page.locator('.variable-detail .icon-btn.is-danger-hover').click();
  await confirmDanger();
  assert.equal(await page.locator('.variable-card').count(), 6);
});

await step('脚本页：访问原文件、接管编辑、恢复自动生成、注释开关与新建手写脚本', async () => {
  await nav('脚本');
  await page.waitForTimeout(500);
  assert.equal(await page.locator('.script-status-pill').innerText(), '自动生成');
  const content = await page.locator('.cm-content').innerText();
  assert.ok(content.includes("# [Ren'Py原生功能"));
  await shot('09-script-editor');

  // 直接输入 -> 自动进入手动覆盖
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type('\n# e2e manual note', { delay: 5 });
  await page.waitForTimeout(350);
  assert.equal(await page.locator('.script-status-pill').innerText(), '手动覆盖');
  assert.match(await page.locator('.script-toolbar-note').innerText(), /手动覆盖中/);
  await page.getByRole('button', { name: /恢复自动生成/ }).click();
  await confirmDanger();
  assert.equal(await page.locator('.script-status-pill').innerText(), '自动生成');

  // 新建手写脚本
  await page.getByRole('button', { name: /新建手写脚本/ }).click();
  await page.locator('.script-create-form input').fill('extras/e2e_note.rpy');
  await page.getByRole('button', { name: '创建', exact: true }).click();
  await page.waitForTimeout(300);
  assert.match(await page.locator('.script-active-name').innerText(), /extras\/e2e_note\.rpy/);
  assert.equal(await page.locator('.script-status-pill').innerText(), '手写文件');

  // 导入本地 .rpy：成为手写文件
  await page.locator('.script-side input[type=file]').setInputFiles(path.join(ROOT, 'tests/fixtures/custom_import.rpy'));
  await page.waitForTimeout(350);
  assert.match(await page.locator('.script-active-name').innerText(), /custom_import\.rpy/);
  assert.equal(await page.locator('.script-status-pill').innerText(), '手写文件');
  assert.ok((await page.locator('.cm-content').innerText()).includes('stage_lab_imported_helper'));

  // 注释开关只影响自动生成文件
  await page.locator('.script-file-item').filter({ hasText: 'script.rpy' }).first().click();
  await page.waitForTimeout(250);
  await page.locator('.annotation-toggle .switch').click();
  await page.waitForTimeout(350);
  const plain = await page.locator('.cm-content').innerText();
  assert.ok(!plain.includes("Ren'Py原生功能"), 'annotation toggle off should hide generated annotations');
  await page.locator('.annotation-toggle .switch').click();
  await page.waitForTimeout(350);
  const withNotes = await page.locator('.cm-content').innerText();
  assert.ok(withNotes.includes("Ren'Py原生功能"), 'annotation toggle on should restore annotations');
});

await step('导出 Ren\'Py 工程 ZIP 并校验内容大小与成功提示', async () => {
  await page.locator('.topbar-export').click();
  await page.waitForTimeout(350);
  await shot('10-export-modal');
  const downloadPromise = page.waitForEvent('download', { timeout: 60000 });
  await page.getByRole('button', { name: /导出 Ren'Py 工程 ZIP/ }).click();
  const download = await downloadPromise;
  const zipPath = path.join(SHOTS, 'e2e-export.zip');
  await download.saveAs(zipPath);
  assert.ok(fs.statSync(zipPath).size > 1_000_000, 'exported ZIP should contain scripts and assets');
  await page.locator('.export-success').waitFor({ state: 'visible' });
  assert.match(await page.locator('.export-success-title').innerText(), /打包完成/);
  await page.getByRole('button', { name: '关闭', exact: true }).last().click();
  await page.waitForTimeout(250);
});

await step('刷新页面后工程仍从 IndexedDB 恢复（手写脚本保留）', async () => {
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.stage-workspace', { timeout: 15000 });
  await page.waitForTimeout(700);
  assert.match(await page.locator('.project-chip-name').innerText(), /雨停之后/);
  await nav('脚本');
  assert.ok(await page.locator('.script-file-item').filter({ hasText: 'extras/e2e_note.rpy' }).count() > 0);
});

await step('角色管理：添加 NVL 角色并删除', async () => {
  await page.locator('.topbar .icon-btn[aria-label="角色管理"]').click();
  await page.waitForTimeout(350);
  assert.equal(await page.locator('.character-row').count(), 7);
  await page.getByRole('button', { name: /添加 NVL 角色/ }).click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.character-row').count(), 8);
  const lastRow = page.locator('.character-row').last();
  await lastRow.locator('.icon-btn.is-danger-hover').click();
  await confirmDanger();
  assert.equal(await page.locator('.character-row').count(), 7);
  await page.locator('.modal-close').click();
  await page.waitForTimeout(250);
});

await step('帮助手册（Ren\'Py 对照）与工程菜单可用', async () => {
  await page.locator('.topbar .icon-btn[aria-label^="帮助"]').click();
  await page.waitForTimeout(300);
  await page.locator('.help-tabs .segmented-item').filter({ hasText: "Ren'Py 对照" }).click();
  await page.waitForTimeout(250);
  const helpText = await page.locator('.help-modal .modal-body').innerText();
  assert.ok(await page.locator('.help-table a[href*="nvl_mode.html"]').count() > 0, 'NVL doc link present');
  assert.ok(await page.locator('.help-table a[href*="displaying_images.html"]').count() > 0, 'images doc link present');
  assert.ok(helpText.includes('doc.renpy.cn'));
  await shot('11-help-renpy-reference');
  await page.locator('.modal-close').click();
  await page.locator('.project-chip').click();
  await page.getByRole('button', { name: /新建 \/ 切换工程/ }).click();
  await page.waitForTimeout(250);
  assert.ok(await page.locator('.newproj-card').count() === 2);
  // Esc 统一关闭弹窗（焦点不在输入框时）
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.newproj-card').count(), 0);
});

await step('白天 / 黑夜模式切换、全页面适配与刷新后保持', async () => {
  // 当前为默认黑夜模式
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
  await page.locator('.theme-switch').click();
  await page.waitForTimeout(650);
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light');
  assert.equal(await page.evaluate(() => localStorage.getItem('stagelab.theme')), 'light');
  await page.locator('.nav-tab').filter({ hasText: '舞台' }).click();
  await page.waitForTimeout(600);
  // 等上一步的提示自动消失，保持截图干净
  if (await page.locator('.toast').count()) {
    await page.locator('.toast').waitFor({ state: 'detached', timeout: 6000 }).catch(() => {});
  }
  await shot('12-light-theme');
  assert.equal(await page.locator('.theme-switch').getAttribute('title'), '切换到黑夜模式 · 深色沉浸界面');
  // 白天模式：调试 HUD、时间轴与属性面板都可读（用计算样式确认亮色背景与深色文字）
  await page.locator('.preview-controls .icon-btn[aria-label^="调试 HUD"]').click();
  await page.waitForTimeout(300);
  const lightDebugBg = await page.locator('.debug-strip').evaluate((el) => getComputedStyle(el).backgroundImage);
  const lightText = await page.locator('.preview-stage-name').evaluate((el) => getComputedStyle(el).color);
  assert.match(lightDebugBg, /linear-gradient/, 'debug strip uses a paper background in light mode');
  assert.ok(lightText !== 'rgb(233, 237, 246)', 'stage title switches to dark ink in light mode');
  assert.equal(await page.locator('.app-tooltip').count(), 0);
  await page.locator('.nav-tab').filter({ hasText: '素材库' }).click();
  await page.waitForTimeout(450);
  await shot('13-light-assets');
  await page.locator('.nav-tab').filter({ hasText: '路线图' }).click();
  await page.waitForTimeout(600);
  await shot('14-light-routes');
  await page.locator('.nav-tab').filter({ hasText: '脚本' }).click();
  await page.waitForTimeout(500);
  const editorBg = await page.locator('.cm-editor').evaluate((el) => getComputedStyle(el).backgroundColor);
  assert.notEqual(editorBg, 'rgb(12, 15, 23)', 'code editor uses a light theme in day mode');
  // 刷新后主题保持
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.stage-workspace', { timeout: 15000 });
  await page.waitForTimeout(650);
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light');
  // 切回黑夜模式
  await page.locator('.theme-switch').click();
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
  assert.equal(await page.evaluate(() => localStorage.getItem('stagelab.theme')), 'dark');
});

await step('日志与终端：捕获错误、执行内置与系统命令并导出日志', async () => {
  await page.locator('.nav-tab').filter({ hasText: '舞台' }).click();
  await page.waitForTimeout(350);
  await page.locator('.log-toggle').click();
  await page.waitForSelector('.log-dock.is-open');
  await page.waitForTimeout(260);
  await page.waitForFunction(() => /本地终端已连接/.test(document.querySelector('.log-backend')?.textContent || ''), null, { timeout: 8000 });

  // 触发一条可控的 console.error，确认被日志面板捕获（E2E 结尾会过滤这个哨兵错误）
  await page.evaluate(() => console.error('[e2e-log-test] 模拟错误', new Error('e2e-stack')));
  await page.waitForFunction(
    () => [...document.querySelectorAll('.log-row')].some((el) => el.textContent?.includes('[e2e-log-test] 模拟错误')),
    null,
    { timeout: 5000 },
  );
  const sentinelRow = page.locator('.log-row.is-error').filter({ hasText: '[e2e-log-test] 模拟错误' }).first();
  assert.ok((await sentinelRow.innerText()).includes('e2e-stack'), 'error stack is visible in the log detail');
  await page.waitForSelector('.log-badge');
  assert.ok(Number(await page.locator('.log-badge').innerText()) >= 1);
  await shot('15-log-output');

  // 内置命令
  await page.locator('.log-tab').filter({ hasText: '终端' }).click();
  await page.waitForTimeout(300);
  await page.locator('.terminal-input').fill('info');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => /Ren'Py StageLab 1\.0\.0/.test(document.querySelector('.terminal-screen')?.innerText || ''), null, { timeout: 5000 });
  assert.ok((await page.locator('.terminal-screen').innerText()).includes('工程「雨停之后」'));

  // 系统命令（经由本地启动器后端）
  await page.locator('.terminal-input').fill('node -v');
  await page.keyboard.press('Enter');
  await page.waitForFunction(
    () => {
      const text = document.querySelector('.terminal-screen')?.innerText || '';
      const i = text.lastIndexOf('› node -v');
      return i >= 0 && /退出码 0/.test(text.slice(i)) && /v\d+\.\d+\.\d+/.test(text.slice(i));
    },
    null,
    { timeout: 15000 },
  );
  assert.match(await page.locator('.terminal-screen').innerText(), /v\d+\.\d+\.\d+/);
  await shot('15-terminal-panel');

  // 导出日志
  const downloadPromise = page.waitForEvent('download', { timeout: 15000 });
  await page.locator('.log-export').click();
  const download = await downloadPromise;
  const logPath = path.join(SHOTS, 'e2e-log-export.txt');
  await download.saveAs(logPath);
  const exported = fs.readFileSync(logPath, 'utf8');
  assert.match(download.suggestedFilename(), /stagelab-log_.*\.log$/);
  assert.ok(exported.includes("Ren'Py StageLab 诊断日志"));
  assert.ok(exported.includes('[e2e-log-test] 模拟错误'));
  assert.ok(exported.includes('e2e-stack'));
  assert.match(exported, /v\d+\.\d+\.\d+/);
  assert.ok(exported.includes('==== 后端日志'));
  assert.ok(exported.includes('终端命令结束'));
  assert.ok(exported.includes('工程：雨停之后'));

  // Esc 关闭；Ctrl + 反引号重新打开；再次 Esc 关闭
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.log-dock.is-open').count(), 0);
  await page.keyboard.press('Control+Backquote');
  await page.waitForTimeout(350);
  assert.equal(await page.locator('.log-dock.is-open').count(), 1);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.log-dock.is-open').count(), 0);
});

await step('UI 编辑器：参考标准、拖动缩放、功能库与任意舞台按钮', async () => {
  await nav('界面');
  await page.waitForTimeout(500);

  // 参考标准与示例按钮
  const reference = await page.locator('.ui-reference-panel').innerText();
  assert.ok(reference.includes('1920 × 1080'), 'design resolution reference present');
  assert.ok(reference.includes('16:9'), 'aspect ratio reference present');
  assert.ok(reference.includes('4:1'), 'button ratio reference present');
  assert.ok(reference.includes('按钮尺寸参考'), 'button size presets listed');
  const referenceStrip = await page.locator('.ui-ref-strip').innerText();
  assert.ok(referenceStrip.includes('安全区') && referenceStrip.includes('1280×720'));
  assert.equal(await page.locator('.ui-edit-button').count(), 1);
  assert.ok((await page.locator('.ui-edit-button').innerText()).includes('成就浏览'));

  // 选中后拖动位置
  await page.locator('.ui-edit-button').click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.ui-field-width input').inputValue(), '320');
  assert.equal(await page.locator('.ui-field-height input').inputValue(), '80');
  const xBeforeDrag = Number(await page.locator('.ui-field-x input').inputValue());
  const buttonBox = await page.locator('.ui-edit-button').boundingBox();
  assert.ok(buttonBox, 'preview button has a bounding box');
  await page.mouse.move(buttonBox.x + buttonBox.width / 2, buttonBox.y + buttonBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(buttonBox.x + buttonBox.width / 2 - 34, buttonBox.y + buttonBox.height / 2 + 18, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(350);
  const xAfterDrag = Number(await page.locator('.ui-field-x input').inputValue());
  assert.ok(xAfterDrag < xBeforeDrag - 20, `dragging should move button left (${xBeforeDrag} → ${xAfterDrag})`);

  // 拖右下角手柄缩放
  const widthBeforeResize = Number(await page.locator('.ui-field-width input').inputValue());
  const heightBeforeResize = Number(await page.locator('.ui-field-height input').inputValue());
  const handleBox = await page.locator('.ui-resize-handle').boundingBox();
  assert.ok(handleBox, 'selected button exposes a resize handle');
  await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(handleBox.x + handleBox.width / 2 + 22, handleBox.y + handleBox.height / 2 + 10, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(350);
  const widthAfterResize = Number(await page.locator('.ui-field-width input').inputValue());
  const heightAfterResize = Number(await page.locator('.ui-field-height input').inputValue());
  assert.ok(widthAfterResize > widthBeforeResize, `resize should grow width (${widthBeforeResize} → ${widthAfterResize})`);
  assert.ok(heightAfterResize > heightBeforeResize, `resize should grow height (${heightBeforeResize} → ${heightAfterResize})`);

  // 精确输入尺寸并用参考预设恢复；对齐到安全区右上角
  await page.locator('.ui-field-width input').fill('360');
  await page.locator('.ui-field-width input').blur();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.ui-field-width input').inputValue(), '360');
  await page.locator('.ui-preset-btn').filter({ hasText: '标准功能按钮' }).click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.ui-field-width input').inputValue(), '320');
  assert.equal(await page.locator('.ui-field-height input').inputValue(), '80');
  await page.locator('.ui-align-row').filter({ hasText: '水平' }).locator('button').filter({ hasText: '右安全边' }).click();
  await page.locator('.ui-align-row').filter({ hasText: '垂直' }).locator('button').filter({ hasText: '上安全边' }).click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.ui-field-x input').inputValue(), '1664');
  assert.equal(await page.locator('.ui-field-y input').inputValue(), '94');

  // 新建一个「设置」功能，改名后导入到另一个舞台
  await page.locator('.ui-add-feature').click();
  await page.waitForSelector('.ui-feature-menu');
  await page.locator('.ui-feature-menu > button').filter({ hasText: '自带设置界面' }).click();
  await page.waitForTimeout(400);
  assert.equal(await page.locator('.ui-feature-row').count(), 2);
  await page.locator('.ui-field-feature-name input').fill('设置菜单');
  await page.locator('.ui-field-feature-name input').blur();
  await page.waitForTimeout(350);
  await page.getByLabel('UI 编辑器当前舞台').selectOption({ label: '天台 · 月与夜风' });
  await page.waitForTimeout(500);
  assert.ok((await page.locator('.ui-side-buttons').innerText()).includes('本舞台按钮 · 0'));
  await page.locator('.ui-feature-row').filter({ hasText: '设置菜单' }).locator('.ui-feature-add-button').click();
  await page.waitForTimeout(450);
  assert.equal(await page.locator('.ui-edit-button').count(), 1);
  assert.ok((await page.locator('.ui-edit-button').innerText()).includes('设置菜单'));
  await page.locator('.ui-field-label input').fill('设置');
  await page.locator('.ui-field-label input').blur();
  await page.waitForTimeout(300);
  await page.locator('.ui-preset-btn').filter({ hasText: '紧凑按钮' }).click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.ui-field-width input').inputValue(), '240');
  assert.equal(await page.locator('.ui-field-height input').inputValue(), '64');
  await page.locator('.ui-field-x input').fill('1704');
  await page.locator('.ui-field-x input').blur();
  await page.locator('.ui-field-y input').fill('86');
  await page.locator('.ui-field-y input').blur();
  await page.waitForTimeout(350);
  assert.equal(await page.locator('.ui-field-x input').inputValue(), '1704');
  assert.equal(await page.locator('.ui-field-y input').inputValue(), '86');
  assert.ok((await page.locator('.ui-edit-button').innerText()).includes('设置'));
  if (await page.locator('.toast').count()) {
    await page.locator('.toast').first().waitFor({ state: 'detached', timeout: 6000 }).catch(() => {});
  }
  await shot('16-ui-editor');

  // 功能编辑器：成就列表可增删
  await page.locator('.ui-feature-row').filter({ hasText: '成就浏览库' }).locator('.ui-feature-main').click();
  await page.waitForTimeout(400);
  assert.equal(await page.locator('.ui-achievement-row').count(), 5);
  await page.locator('.ui-add-achievement').click();
  await page.waitForTimeout(350);
  assert.equal(await page.locator('.ui-achievement-row').count(), 6);
  await page.locator('.ui-achievement-row').last().locator('.ui-achievement-tools .icon-btn').last().click();
  await page.waitForTimeout(350);
  assert.equal(await page.locator('.ui-achievement-row').count(), 5);

  // 回到序章，在舞台预览中点击成就按钮打开功能预览
  await page.getByLabel('UI 编辑器当前舞台').selectOption({ label: '序章 · 黄昏教室' });
  await page.waitForTimeout(450);
  await nav('舞台');
  await page.waitForTimeout(500);
  const achievementButton = page.locator('.stage-button').filter({ hasText: '成就浏览' });
  assert.equal(await achievementButton.count(), 1);
  await achievementButton.click();
  await page.waitForSelector('.stage-feature-modal');
  const modalText = await page.locator('.stage-feature-modal').innerText();
  assert.ok(modalText.includes('成就浏览库'));
  assert.ok(modalText.includes('初次见面'));
  assert.ok(modalText.includes('已解锁 1 / 5'));
  await page.waitForTimeout(250);
  await shot('17-stage-achievements');
  await page.locator('.stage-feature-close').click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.stage-feature-modal').count(), 0);

  // 脚本页确认生成结果
  await nav('脚本');
  await page.waitForTimeout(450);
  await page.locator('.script-file-item').filter({ hasText: 'stage_ui.rpy' }).click();
  await page.waitForTimeout(450);
  const uiCodeTop = await page.locator('.cm-content').innerText();
  assert.ok(uiCodeTop.includes('screen stagelab_feature_feature_achievements():'));
  // CodeMirror 只渲染视口内的行：跳到文末再检查各舞台按钮 screen 与动作
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+End');
  await page.waitForTimeout(500);
  const uiCodeBottom = await page.locator('.cm-content').innerText();
  assert.ok(uiCodeBottom.includes('screen stagelab_ui_stage_rooftop_night():'));
  assert.ok(uiCodeBottom.includes('action ShowMenu("preferences")'));
  assert.ok(uiCodeBottom.includes('设置'));
  await shot('18-ui-generated-script');
});

await step('开场与菜单：工作室 Logo、四类菜单与多套 UI 套件', async () => {
  await nav('开场菜单');
  await page.waitForSelector('.frontend-editor-view', { timeout: 10000 });
  await page.waitForTimeout(500);
  const settle = async () => {
    await page.waitForTimeout(1100);
    if (await page.locator('.toast').count()) {
      await page.locator('.toast').first().waitFor({ state: 'detached', timeout: 6000 }).catch(() => {});
    }
  };
  assert.equal(await page.locator('.frontend-logo-row').count(), 1);
  assert.ok((await page.locator('.frontend-editor-view').innerText()).includes('开场工作室 Logo'));

  // 添加第二个 Logo：改标题、时长并关闭跳过
  await page.locator('.frontend-add-logo-toolbar').click();
  await page.waitForTimeout(450);
  assert.equal(await page.locator('.frontend-logo-row').count(), 2);
  await page.locator('.frontend-field-logo-title input').fill('STARLIGHT');
  await page.locator('.frontend-field-logo-title input').blur();
  await page.locator('.frontend-field-logo-duration input').fill('1.8');
  await page.locator('.frontend-field-logo-duration input').blur();
  await page.getByRole('switch', { name: '允许点击跳过' }).click();
  await page.waitForTimeout(500);
  assert.equal(await page.locator('.frontend-logo-title').innerText(), 'STARLIGHT');
  assert.ok((await page.locator('.frontend-editor-view').innerText()).includes('不能跳过') || (await page.locator('.ui-inspector-inline').innerText()).includes('hard pause'));
  assert.ok((await page.locator('.ui-preview-foot').innerText()).includes('stagelab_splash_logo_2'));
  await settle();
  await shot('25-frontend-logo');

  // 开始菜单：改标题并新增一个自定义 screen 按钮
  await page.locator('.frontend-page-btn').filter({ hasText: '开始菜单' }).click();
  await page.waitForTimeout(500);
  assert.equal(await page.locator('.frontend-menu-title').innerText(), '雨停之后');
  assert.equal(await page.locator('.ui-edit-button').count(), 4);
  await page.locator('.frontend-field-menu-title input').fill('雨停之后 · 序');
  await page.locator('.frontend-field-menu-title input').blur();
  await page.locator('.frontend-add-button').click();
  await page.waitForTimeout(500);
  assert.equal(await page.locator('.ui-edit-button').count(), 5);
  await page.locator('.frontend-field-button-label input').fill('制作人员');
  await page.locator('.frontend-field-button-label input').blur();
  await page.getByLabel('菜单按钮动作').selectOption('custom_screen');
  await page.waitForTimeout(400);
  await page.locator('.frontend-field-button-target input').fill('my_credits');
  await page.locator('.frontend-field-button-target input').blur();
  await page.waitForTimeout(450);
  assert.equal(await page.locator('.frontend-menu-title').innerText(), '雨停之后 · 序');
  assert.ok((await page.locator('.ui-edit-button.is-selected').innerText()).includes('制作人员'));
  await settle();
  await shot('26-frontend-main-menu');

  // 其它菜单可独立编辑：暂停菜单默认标题 / 设置菜单的偏好按钮
  await page.locator('.frontend-page-btn').filter({ hasText: '暂停菜单' }).click();
  await page.waitForTimeout(450);
  assert.equal(await page.locator('.frontend-menu-title').innerText(), '暂停');
  await page.locator('.frontend-page-btn').filter({ hasText: '设置菜单' }).click();
  await page.waitForTimeout(450);
  const settingsText = await page.locator('.frontend-editor-view').innerText();
  assert.ok(settingsText.includes('窗口模式'));
  assert.ok(settingsText.includes('更多设置（原生）'));

  // 新建 DLC UI 套件并设置条件；它的菜单与默认套件互相独立
  await page.locator('.frontend-add-set').click();
  await page.waitForTimeout(550);
  assert.equal(await page.locator('.frontend-set-row').count(), 2);
  await page.locator('.frontend-field-set-name input').fill('夜篇 DLC');
  await page.locator('.frontend-field-set-name input').blur();
  await page.locator('.frontend-field-set-condition input').fill('route_akari');
  await page.locator('.frontend-field-set-condition input').blur();
  await page.waitForTimeout(450);
  assert.equal(await page.locator('.frontend-set-row').filter({ hasText: '夜篇 DLC' }).count(), 1);
  await page.locator('.frontend-page-btn').filter({ hasText: '开始菜单' }).click();
  await page.waitForTimeout(450);
  await page.locator('.frontend-field-menu-title input').fill('夜篇 · 开始');
  await page.locator('.frontend-field-menu-title input').blur();
  await page.waitForTimeout(450);
  assert.equal(await page.locator('.frontend-menu-title').innerText(), '夜篇 · 开始');
  await page.locator('.frontend-set-main').first().click();
  await page.waitForTimeout(450);
  assert.equal(await page.locator('.frontend-menu-title').innerText(), '雨停之后 · 序');
  await settle();
  await shot('27-frontend-ui-sets');

  // 生成结果：stage_frontend.rpy
  await nav('脚本');
  await page.waitForTimeout(500);
  await page.locator('.script-file-item').filter({ hasText: 'stage_frontend.rpy' }).click();
  await page.waitForTimeout(550);
  const frontTop = await page.locator('.cm-content').innerText();
  assert.ok(frontTop.includes('label splashscreen:'));
  assert.ok(frontTop.includes('screen stagelab_splash_logo_1():'));
  assert.ok(frontTop.includes('screen stagelab_splash_logo_2():'));
  await page.locator('.cm-content').click();
  await page.keyboard.press('PageDown');
  await page.waitForTimeout(450);
  const frontMid = await page.locator('.cm-content').innerText();
  assert.ok((frontTop + frontMid).includes('hard=True'));
  await page.keyboard.press('Control+End');
  await page.waitForTimeout(500);
  let frontBottom = '';
  for (let i = 0; i < 3; i++) {
    frontBottom = (await page.locator('.cm-content').innerText()) + '\n' + frontBottom;
    if (frontBottom.includes('screen main_menu():')) break;
    await page.keyboard.press('PageUp');
    await page.waitForTimeout(400);
  }
  assert.ok(frontBottom.includes('screen main_menu():'));
  assert.ok(frontBottom.includes('screen stagelab_menu_pause():'));
  assert.ok(frontBottom.includes('use stagelab_menu_main_set_2'));
  assert.ok(frontBottom.includes('if route_akari:'));
  assert.ok(frontBottom.includes('use stagelab_menu_pause_set_2'));
  await shot('28-frontend-generated-script');
});

await step('成就编辑器：Steam App ID、稀有 / 图标 / 条件与 Steamworks 清单', async () => {
  const waitNoToast = async () => {
    await page.waitForFunction(() => !document.querySelector('.toast'), null, { timeout: 7000 }).catch(() => {});
    await page.waitForTimeout(350);
  };
  await nav('成就');
  await page.waitForSelector('.achievements-view', { timeout: 10000 });
  await page.waitForTimeout(550);
  assert.ok((await page.locator('.achievements-view').innerText()).includes('成就编辑器'));
  assert.equal(await page.locator('.ach-card').count(), 5);
  assert.equal(await page.locator('.ach-row').count(), 5);
  assert.equal(await page.locator('.ach-appid-input').inputValue(), '');

  // Steam App ID
  await page.locator('.ach-appid-input').fill('480');
  await page.waitForTimeout(350);
  assert.ok((await page.locator('.ach-steam-side').innerText()).includes('已配置'));

  // 选中「雨停之后」，设为稀有并上传 512×512 图标（会被提示推荐 256×256）
  await page.locator('.ach-row').nth(1).click();
  await page.waitForTimeout(350);
  assert.equal(await page.locator('.ach-api-input').inputValue(), 'ACH_AFTER_RAIN');
  await page.locator('.ach-rare-row .switch').click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.ach-rare-row .switch').getAttribute('aria-checked'), 'true');
  await page.locator('.ach-icon-file-input').setInputFiles(path.join(ROOT, 'public', 'writer', 'icon-512.png'));
  await page.waitForSelector('.ach-icon-preview img', { timeout: 6000 });
  await page.waitForTimeout(550);
  assert.ok((await page.locator('.ui-right').innerText()).includes('game/ui/icon-512.png'));
  await waitNoToast();

  // 新建成就：可读的默认 API 名称 + 条件 / 描述编辑
  await page.locator('.ach-add-achievement').click();
  await page.waitForTimeout(450);
  assert.equal(await page.locator('.ach-row').count(), 6);
  assert.equal(await page.locator('.ach-api-input').inputValue(), 'ACH_NEW_ACHIEVEMENT');
  await page.locator('.ui-right .field').filter({ hasText: '成就名称' }).locator('input').first().fill('E2E 新成就');
  await page.locator('.ui-right .field').filter({ hasText: '成就描述' }).locator('textarea').fill('E2E 成就描述：用于验证 Steam 成就编辑。');
  await page.locator('.ach-condition-input').fill('route_akari');
  await page.waitForTimeout(450);
  assert.ok((await page.locator('.ach-wall').innerText()).includes('E2E 新成就'));
  assert.ok((await page.locator('.ach-condition-preview').innerText()).includes('尚未满足'));

  // 复制并删除副本；随后删除新建成就，恢复 5 个
  await page.locator('.ui-right button[title="复制成就"]').click();
  await page.waitForTimeout(450);
  assert.equal(await page.locator('.ach-row').count(), 7);
  assert.equal(await page.locator('.ach-api-input').inputValue(), 'ACH_NEW_ACHIEVEMENT_COPY');
  await page.locator('.ui-right button[title="删除成就"]').click();
  await page.waitForSelector('.confirm-actions');
  await confirmDanger();
  await page.waitForTimeout(450);
  assert.equal(await page.locator('.ach-row').count(), 6);
  await page.locator('.ach-row').filter({ hasText: 'E2E 新成就' }).click();
  await page.waitForTimeout(300);
  await page.locator('.ui-right button[title="删除成就"]').click();
  await page.waitForSelector('.confirm-actions');
  await confirmDanger();
  await page.waitForTimeout(450);
  assert.equal(await page.locator('.ach-row').count(), 5);

  // 回到「雨停之后」展示成就墙
  await page.locator('.ach-row').nth(1).click();
  await page.waitForSelector('.ach-card.is-selected');
  await waitNoToast();
  const wallText = await page.locator('.ach-wall').innerText();
  assert.ok(wallText.includes('稀有'));
  assert.ok((await page.locator('.ach-card').nth(1).locator('img').count()) === 1);
  await shot('32-achievements-editor');

  // Steamworks 对照清单
  await page.locator('.ach-main-toolbar .segmented button').filter({ hasText: 'Steamworks 清单' }).click();
  await page.waitForTimeout(500);
  assert.equal(await page.locator('.ach-manifest-row').count(), 5);
  const steamText = await page.locator('.ach-main-scroll').innerText();
  assert.ok(steamText.includes('480'));
  assert.ok(steamText.includes('ACH_AFTER_RAIN'));
  assert.ok(steamText.includes('game/ui/icon-512.png'));
  await shot('33-achievements-steamworks');

  // 下载 Steamworks JSON 清单
  const [manifestDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('.ach-download-manifest').click(),
  ]);
  const manifestPath = path.join(SHOTS, 'e2e-steam-achievements.json');
  await manifestDownload.saveAs(manifestPath);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.appId, '480');
  assert.equal(manifest.achievements.length, 5);
  const afterRain = manifest.achievements.find((a) => a.apiName === 'ACH_AFTER_RAIN');
  assert.equal(afterRain.rare, true);
  assert.equal(afterRain.icon, 'ui/icon-512.png');
  assert.equal(afterRain.condition, 'route_akari or route_shizuku');

  // 生成代码：App ID、数据里的图标 / 稀有标记、注册 / 自动解锁 / 同步
  await nav('脚本');
  await page.waitForTimeout(450);
  await page.locator('.script-file-item').filter({ hasText: 'stage_ui.rpy' }).click();
  await page.waitForTimeout(550);
  const achCodeTop = await page.locator('.cm-content').innerText();
  assert.ok(achCodeTop.includes('define config.steam_appid = 480'));
  assert.ok(achCodeTop.includes('"rare": True, "icon": "ui/icon-512.png"'));
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+End');
  await page.waitForTimeout(500);
  let achCodeRest = '';
  for (let i = 0; i < 6; i++) {
    achCodeRest += '\n' + (await page.locator('.cm-content').innerText());
    if (achCodeRest.includes('config.start_interact_callbacks.append(stagelab_achievements_check)')) break;
    await page.keyboard.press('PageUp');
    await page.waitForTimeout(400);
  }
  assert.ok(achCodeRest.includes('achievement.register(_ach["id"], steam=_ach["steam"])'));
  assert.ok(achCodeRest.includes('achievement.grant(_ach["id"])'));
  assert.ok(achCodeRest.includes('achievement.sync()'));
  assert.ok(achCodeRest.includes('config.start_interact_callbacks.append(stagelab_achievements_check)'));
});

await step('右键快捷菜单：舞台属性、对白快速编辑与预制特效 / 音效', async () => {
  await nav('舞台');
  await page.locator('.stage-row').first().click();
  await page.waitForTimeout(450);
  await page.waitForFunction(() => !document.querySelector('.toast'), null, { timeout: 6000 }).catch(() => {});

  // 右键舞台空白处：属性、字体与删除
  const frameBox = await page.locator('.stage-frame').boundingBox();
  assert.ok(frameBox, 'stage frame visible');
  await page.mouse.click(frameBox.x + frameBox.width * 0.5, frameBox.y + frameBox.height * 0.27, { button: 'right' });
  await page.waitForSelector('.context-menu');
  const stageMenu = await page.locator('.context-menu').innerText();
  assert.ok(stageMenu.includes('打开舞台属性'));
  assert.ok(stageMenu.includes('删除舞台'));
  assert.ok(stageMenu.includes('字体与排版'));
  await page.waitForTimeout(280);
  await shot('34-context-menu');
  await page.locator('.context-menu-item[data-action="stage-properties"]').click();
  await page.waitForTimeout(350);
  assert.equal(await page.locator('.context-menu').count(), 0);
  assert.ok((await page.locator('.inspector').innerText()).includes('舞台设置'));

  // 右键对白片段：快速编辑
  const firstDialogue = page.locator('.tl-clip.is-dialogue').first();
  await firstDialogue.waitFor({ state: 'visible' });
  await firstDialogue.click({ button: 'right' });
  await page.waitForSelector('.context-menu');
  const dialogueMenu = await page.locator('.context-menu').innerText();
  assert.ok(dialogueMenu.includes('快速编辑对白'));
  assert.ok(dialogueMenu.includes('快速添加演出效果'));
  assert.ok(dialogueMenu.includes('镜头震动'));
  assert.ok(dialogueMenu.includes('快速添加音效'));
  await page.locator('.context-menu-item[data-action="quick-edit"]').click();
  await page.waitForSelector('.quick-edit-dialog');
  await page.locator('.quick-edit-text').fill('右键改词：雨还在下。');
  await page.locator('.quick-edit-save').click();
  await page.waitForTimeout(500);
  assert.equal(await page.locator('.quick-edit-dialog').count(), 0);
  assert.ok((await page.locator('.tl-clip.is-dialogue').first().innerText()).includes('右键改词'));

  // 右键对白片段：快捷添加预制镜头震动
  const effectsBefore = await page.locator('.tl-clip.is-effect').count();
  await page.locator('.tl-clip.is-dialogue').first().click({ button: 'right' });
  await page.waitForSelector('.context-menu');
  await page.locator('.context-menu-item[data-action="fx-shake"]').click();
  await page.waitForTimeout(450);
  assert.equal(await page.locator('.tl-clip.is-effect').count(), effectsBefore + 1);
  assert.ok((await page.locator('.tl-clip.is-effect').filter({ hasText: '镜头震动' }).count()) >= 1);
  assert.ok((await page.locator('.inspector').innerText()).includes('演出特效'));

  // 右键对白片段：快捷添加预制音效
  const sfxBefore = await page.locator('.tl-clip.is-sfx').count();
  await page.locator('.tl-clip.is-dialogue').first().click({ button: 'right' });
  await page.waitForSelector('.context-menu');
  const sfxItem = page.locator('.context-menu-item[data-action^="sfx-"]').first();
  assert.ok((await sfxItem.count()) > 0, '演示工程应包含可快速添加的音效素材');
  await sfxItem.click();
  await page.waitForTimeout(450);
  assert.equal(await page.locator('.tl-clip.is-sfx').count(), sfxBefore + 1);
  assert.ok((await page.locator('.inspector').innerText()).includes('音效'));

  // 预览画布中的 ADV 对白同样可以右键打开快捷菜单
  await seekRuler(3.2);
  await page.locator('.adv-box').waitFor({ state: 'visible' });
  await page.locator('.adv-box').click({ button: 'right' });
  await page.waitForSelector('.context-menu');
  assert.ok((await page.locator('.context-menu').innerText()).includes('快速编辑对白'));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  assert.equal(await page.locator('.context-menu').count(), 0);

  // NVL 片段：右键 → 快速编辑页弹窗可打开并取消
  const nvlClip = page.locator('.tl-clip.is-nvl').first();
  await nvlClip.waitFor({ state: 'visible' });
  await nvlClip.click({ button: 'right' });
  await page.waitForSelector('.context-menu');
  assert.ok((await page.locator('.context-menu').innerText()).includes('快速编辑 NVL 页'));
  await page.locator('.context-menu-item[data-action="quick-edit"]').click();
  await page.waitForSelector('.quick-edit-dialog');
  assert.ok((await page.locator('.quick-edit-dialog').innerText()).includes('快速编辑 NVL 页面'));
  await page.locator('.quick-edit-cancel').click();
  await page.waitForTimeout(250);
  assert.equal(await page.locator('.quick-edit-dialog').count(), 0);
});

await step('时间轴 UI 切换：默认 UI 持续生效，切换点之后持续使用目标套件', async () => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await nav('舞台');
  await page.locator('.stage-row').first().click();
  await page.waitForTimeout(450);
  await page.waitForFunction(() => !document.querySelector('.toast'), null, { timeout: 6000 }).catch(() => {});

  // 默认持续使用第一套 UI（默认 UI）
  await seekRuler(2.0);
  const uiBadge = page.locator('.preview-ui-set-badge');
  await uiBadge.waitFor({ state: 'visible' });
  const defaultSetId = await uiBadge.getAttribute('data-ui-set-id');
  assert.ok(defaultSetId, 'default UI set id should be visible');
  assert.match(await uiBadge.innerText(), /默认 UI/);
  assert.ok((await page.locator('.stage-button').count()) > 0, '默认 UI 的舞台按钮可见');

  // 3.2s 插入第一个 UI 切换点：默认目标为下一套（夜篇 DLC）
  await seekRuler(3.2);
  await page.locator('[data-insert-kind="ui-switch"]').click();
  await page.waitForTimeout(550);
  assert.equal(await page.locator('.tl-clip.is-ui-switch').count(), 1);
  const inspectorText = await page.locator('.inspector').innerText();
  assert.ok(inspectorText.includes('切换为'));
  assert.ok(inspectorText.includes('夜篇 DLC'));
  const afterSwitchId = await uiBadge.getAttribute('data-ui-set-id');
  assert.ok(afterSwitchId && afterSwitchId !== defaultSetId, 'active UI switches to second set');
  assert.match(await uiBadge.innerText(), /夜篇 DLC/);
  assert.equal(await page.locator('.stage-button').count(), 0, 'UI二号没有舞台按钮时默认 UI 按钮应隐藏');

  // 4.0s 仍持续使用 UI二号；截图
  await seekRuler(4.0);
  await page.waitForTimeout(260);
  assert.match(await uiBadge.innerText(), /夜篇 DLC/);
  await page.locator('.inspector-scroll').evaluate((el) => { el.scrollTop = 0; });
  if (await page.locator('.toast').count()) {
    await page.locator('.toast-close').click();
    await page.waitForTimeout(200);
  }
  await shot('36-ui-switch');

  // 切换点之前仍是默认 UI
  await seekRuler(2.5);
  assert.match(await uiBadge.innerText(), /默认 UI/);
  assert.ok((await page.locator('.stage-button').count()) > 0);
  // 没有后续切换点时，7.5s 仍保持 UI二号
  await seekRuler(7.5);
  assert.match(await uiBadge.innerText(), /夜篇 DLC/);

  // 5.0s 插入第二个切换点：默认目标回到第一套（默认 UI），之后持续使用
  await seekRuler(5.0);
  await page.locator('[data-insert-kind="ui-switch"]').click();
  await page.waitForTimeout(550);
  assert.equal(await page.locator('.tl-clip.is-ui-switch').count(), 2);
  assert.match(await uiBadge.innerText(), /默认 UI/);
  assert.ok((await page.locator('.stage-button').count()) > 0);
  await seekRuler(8.0);
  assert.match(await uiBadge.innerText(), /默认 UI/);
  assert.ok((await page.locator('.stage-button').count()) > 0);

  // 生成脚本：默认 UI 初始化、切换赋值、活动 UI 分发优先、备用条件回退仍在
  await nav('脚本');
  await page.waitForTimeout(450);
  await page.locator('.script-file-item').filter({ hasText: 'stage_ui.rpy' }).click();
  await page.waitForTimeout(450);
  const uiCode = await readFullCode();
  assert.ok(uiCode.includes('default stagelab_active_ui_set = ""'));
  assert.ok(uiCode.includes('if stagelab_active_ui_set:'));
  assert.ok(uiCode.includes('if stagelab_active_ui_set == "default":'));
  assert.ok(uiCode.includes('use stagelab_ui_default_stage_classroom_dusk'));

  await page.locator('.script-file-item').filter({ hasText: 'stage_frontend.rpy' }).click();
  await page.waitForTimeout(450);
  const frontendCode = await readFullCode();
  assert.ok(frontendCode.includes('if stagelab_active_ui_set:'));
  assert.ok(frontendCode.includes('if stagelab_active_ui_set == "set_2":'));
  assert.ok(frontendCode.includes('elif route_akari:'), '备用条件分支保留');
  assert.ok(frontendCode.includes('use stagelab_menu_main_set_2'));
  assert.ok(frontendCode.includes('use stagelab_menu_main_default'));

  await page.locator('.script-file-item').filter({ hasText: 'script.rpy' }).first().click();
  await page.waitForTimeout(450);
  const scriptCode = await readFullCode();
  assert.ok(scriptCode.includes('$ stagelab_active_ui_set = "default"'), '默认 UI 在 label start 初始化');
  assert.ok(scriptCode.includes('$ stagelab_active_ui_set = "set_2"'), '第一个切换点切到 UI二号');
  assert.ok(scriptCode.includes('之后持续使用「夜篇 DLC」'));
  assert.ok(scriptCode.includes('之后持续使用「默认 UI」'), '第二个切换点切回默认 UI');
});

await step('对话界面：按 UI 套件自定义对话框、名牌、NVL 与快捷按钮', async () => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await nav('对话界面');
  await page.waitForSelector('.dialogue-ui-view', { timeout: 10000 });
  await page.waitForTimeout(600);
  assert.equal(await page.locator('.nav-tab').count(), 9, '顶层标签新增对话界面');
  assert.ok((await page.locator('.dialogue-ui-view').innerText()).includes('对话 / NVL 界面套件'));
  assert.equal(await page.locator('.dialogue-design-stage').getAttribute('data-dialogue-preview-mode'), 'adv');
  assert.equal(await page.locator('.dialogue-quick-button').count(), 6);
  assert.equal(await page.locator('.dialogue-panel-wrap[data-panel="namebox"]').count(), 1);
  assert.equal(await page.locator('.dialogue-enable-switch .switch').getAttribute('aria-checked'), 'false');

  // 对话框：默认基础尺寸、缩放与位置（新游戏默认套件）
  await page.locator('.dialogue-field-width input').fill('1280');
  await page.locator('.dialogue-field-width input').blur();
  await page.locator('.dialogue-field-scale input').fill('1.1');
  await page.locator('.dialogue-field-scale input').blur();
  await page.locator('.dialogue-field-x input').fill('46');
  await page.locator('.dialogue-field-x input').blur();
  await page.waitForTimeout(400);
  const dialogueWindow = page.locator('.dialogue-panel-wrap[data-panel="window"]');
  assert.equal(await dialogueWindow.evaluate((el) => el.style.width), '1280px');
  assert.ok((await dialogueWindow.evaluate((el) => el.style.transform)).includes('scale(1.1)'));
  assert.equal(await dialogueWindow.evaluate((el) => el.style.left), '46%');
  assert.ok((await page.locator('.dialogue-effective-size').innerText()).includes('1408 × 264 px'));

  // 名牌：选择并移动 Y 位置
  await page.locator('.dialogue-element-btn[data-dialogue-layer="namebox"]').click();
  await page.waitForTimeout(300);
  assert.ok((await page.locator('.ui-right').innerText()).includes('名牌属性'));
  await page.locator('.dialogue-field-y input').fill('67');
  await page.locator('.dialogue-field-y input').blur();
  await page.waitForTimeout(400);
  assert.equal(await page.locator('.dialogue-panel-wrap[data-panel="namebox"]').evaluate((el) => el.style.top), '67%');

  // 快捷按钮：添加、改文案 / 动作 / 位置 / 尺寸，复制后删除副本
  await page.locator('.dialogue-add-button').click();
  await page.waitForTimeout(450);
  assert.equal(await page.locator('.dialogue-quick-button').count(), 7);
  assert.ok((await page.locator('.ui-right').innerText()).includes('快捷按钮属性'));
  await page.locator('.dialogue-button-field-label input').fill('快进');
  await page.locator('.dialogue-button-field-label input').blur();
  await page.getByLabel('快捷按钮动作').selectOption('quick_save');
  await page.locator('.dialogue-button-field-x input').fill('42');
  await page.locator('.dialogue-button-field-x input').blur();
  await page.locator('.dialogue-button-field-y input').fill('60');
  await page.locator('.dialogue-button-field-y input').blur();
  await page.locator('.dialogue-button-field-width input').fill('112');
  await page.locator('.dialogue-button-field-width input').blur();
  await page.locator('.dialogue-button-field-height input').fill('48');
  await page.locator('.dialogue-button-field-height input').blur();
  await page.waitForTimeout(450);
  const quickButton = page.locator('.dialogue-quick-button').last();
  assert.equal(await quickButton.innerText(), '快进');
  assert.equal(await quickButton.evaluate((el) => el.style.width), '112px');
  assert.equal(await quickButton.evaluate((el) => el.style.height), '48px');
  assert.equal(await quickButton.evaluate((el) => el.style.left), '42%');
  assert.equal(await quickButton.evaluate((el) => el.style.top), '60%');
  await page.locator('.dialogue-duplicate-button').click();
  await page.waitForTimeout(450);
  assert.equal(await page.locator('.dialogue-quick-button').count(), 8);
  await page.locator('.dialogue-delete-button').click();
  await page.waitForTimeout(450);
  assert.equal(await page.locator('.dialogue-quick-button').count(), 7);
  await page.locator('.dialogue-element-btn').last().click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.dialogue-quick-button.is-selected').innerText(), '快进');

  // NVL：独立于 ADV 的窗口缩放与快捷按钮配置
  await page.locator('[data-dialogue-mode-nav="nvl"]').click();
  await page.waitForTimeout(500);
  assert.equal(await page.locator('.dialogue-design-stage').getAttribute('data-dialogue-preview-mode'), 'nvl');
  assert.equal(await page.locator('.dialogue-panel-wrap[data-panel="namebox"]').count(), 0);
  assert.equal(await page.locator('.dialogue-quick-button').count(), 6);
  await page.locator('.dialogue-field-scale input').fill('0.9');
  await page.locator('.dialogue-field-scale input').blur();
  await page.waitForTimeout(400);
  assert.ok(
    (await page.locator('.dialogue-panel-wrap[data-panel="window"]').evaluate((el) => el.style.transform)).includes(
      'scale(0.9)',
    ),
  );

  // 回到 ADV 选中新增按钮，再启用自定义界面
  await page.locator('[data-dialogue-mode-nav="adv"]').click();
  await page.waitForTimeout(500);
  await page.locator('.dialogue-element-btn').last().click();
  await page.waitForTimeout(350);
  await page.locator('.dialogue-enable-switch .switch').click();
  await page.waitForTimeout(500);
  assert.equal(await page.locator('.dialogue-enable-switch .switch').getAttribute('aria-checked'), 'true');
  assert.ok((await page.locator('.ui-preview-toolbar').innerText()).includes('已启用'));
  if (await page.locator('.toast').count()) {
    await page.locator('.toast-close').click();
    await page.waitForTimeout(250);
  }
  await shot('37-dialogue-ui');

  // 生成脚本：覆盖 say / nvl、快捷按钮与 quick_menu，按活动 UI 套件分发
  await nav('脚本');
  await page.waitForTimeout(500);
  await page.locator('.script-file-item').filter({ hasText: 'stage_frontend.rpy' }).click();
  await page.waitForTimeout(500);
  const dialogueCode = await readFullCode();
  assert.ok(dialogueCode.includes('screen say(who, what):'));
  assert.ok(dialogueCode.includes('screen stagelab_say_default(who, what):'));
  assert.ok(dialogueCode.includes('screen stagelab_say_set_2(who, what):'));
  assert.ok(dialogueCode.includes('screen nvl(dialogue, items=None):'));
  assert.ok(dialogueCode.includes('screen stagelab_nvl_default(dialogue, items=None):'));
  assert.ok(dialogueCode.includes('screen stagelab_nvl_set_2(dialogue, items=None):'));
  assert.ok(dialogueCode.includes('if stagelab_active_ui_set == "set_2":'));
  assert.ok(dialogueCode.includes('use stagelab_say_set_2(who, what)'));
  assert.ok(dialogueCode.includes('use stagelab_nvl_set_2(dialogue, items)'));
  assert.ok(dialogueCode.includes('transform stagelab_dialogue_adv_window_default:'));
  assert.ok(dialogueCode.includes('xysize (1280, 240)'));
  assert.ok(dialogueCode.includes('zoom 1.1'));
  assert.ok(dialogueCode.includes('zoom 0.9'));
  assert.ok(dialogueCode.includes('text "快进":'));
  assert.ok(dialogueCode.includes('action QuickSave()'));
  assert.ok(dialogueCode.includes('screen quick_menu():'));
});

await step('字体与排版：上传字体、ADV / NVL 分设字体并覆盖角色颜色', async () => {
  await nav('舞台');
  await page.locator('.topbar button[aria-label="字体与排版"]').click();
  await page.waitForSelector('.typography-modal');
  assert.ok((await page.locator('.typography-modal').innerText()).includes('字体与排版'));
  await page.locator('.typography-file-input').setInputFiles([
    path.join(ROOT, 'tests', 'fixtures', 'e2e-adv-sans.otf'),
    path.join(ROOT, 'tests', 'fixtures', 'e2e-nvl-serif.otf'),
  ]);
  await page.waitForFunction(
    () => document.querySelectorAll('.typography-modal .typography-mode-card select option').length >= 3,
    null,
    { timeout: 8000 },
  );
  await page.waitForTimeout(600);

  const advSelect = page.locator('.typography-mode-card').first().locator('select');
  const nvlSelect = page.locator('.typography-mode-card').nth(1).locator('select');
  const advOption = await advSelect.locator('option').filter({ hasText: 'e2e-adv-sans.otf' }).getAttribute('value');
  const nvlOption = await nvlSelect.locator('option').filter({ hasText: 'e2e-nvl-serif.otf' }).getAttribute('value');
  assert.ok(advOption && nvlOption, 'font uploads appear in ADV / NVL selectors');
  await advSelect.selectOption(advOption);
  await nvlSelect.selectOption(nvlOption);
  await page.waitForTimeout(800);

  const fontCheck = async (selector) =>
    page.locator(selector).evaluate((el) => {
      const family = getComputedStyle(el).fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, '');
      return { family, loaded: document.fonts.check(`16px "${family}"`) };
    });
  const advFont = await fontCheck('.typography-preview.is-adv .typography-preview-adv');
  const nvlFont = await fontCheck('.typography-preview.is-nvl .typography-preview-nvl');
  assert.ok(advFont.loaded && nvlFont.loaded, 'uploaded fonts load as browser FontFace');
  assert.notEqual(advFont.family, nvlFont.family, 'ADV and NVL use different fonts');

  // 角色「明里」使用与 ADV 全局字体不同的字体，并设置台词颜色
  const akariRow = page.locator('.typography-char-row').filter({ has: page.locator('code', { hasText: /^akari$/ }) });
  assert.equal(await akariRow.count(), 1);
  const akariFontSelect = akariRow.locator('.typo-font-control select');
  const serifOption = await akariFontSelect.locator('option').filter({ hasText: 'e2e-nvl-serif.otf' }).getAttribute('value');
  assert.ok(serifOption, 'character font selector lists uploaded fonts');
  await akariFontSelect.selectOption(serifOption);
  await setNativeColor(akariRow.locator('input[type="color"]').last(), '#ffd166');
  await page.waitForTimeout(700);
  const akariPreview = await akariRow.locator('.typography-char-preview').evaluate((el) => ({
    family: getComputedStyle(el).fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, ''),
    color: getComputedStyle(el).color,
  }));
  assert.equal(akariPreview.family, nvlFont.family, 'character font overrides the ADV global font');
  assert.equal(akariPreview.color, 'rgb(255, 209, 102)');

  if (await page.locator('.toast').count()) {
    await page.locator('.toast-close').click();
    await page.waitForTimeout(250);
  }
  await page.locator('.typography-modal .modal-body').evaluate((el) => { el.scrollTop = 120; });
  await page.waitForTimeout(350);
  await shot('35-typography');
  await page.locator('.typography-modal .modal-foot-actions .btn-primary').click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.typography-modal').count(), 0);

  // 舞台预览使用角色字体与台词颜色
  await seekRuler(6.3);
  await page.locator('.adv-box').waitFor({ state: 'visible' });
  const stageTextStyle = await page.locator('.adv-text').evaluate((el) => ({
    family: getComputedStyle(el).fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, ''),
    color: getComputedStyle(el).color,
  }));
  assert.equal(stageTextStyle.family, nvlFont.family);
  assert.equal(stageTextStyle.color, 'rgb(255, 209, 102)');

  // 生成脚本：ADV / NVL 全局 style 字体与角色 who_font / what_font
  await nav('脚本');
  await page.waitForTimeout(450);
  await page.locator('.script-file-item').filter({ hasText: 'stage_characters.rpy' }).click();
  await page.waitForTimeout(500);
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += '\n' + (await page.locator('.cm-content').innerText());
    if (
      code.includes('style say_dialogue') &&
      code.includes('style nvl_dialogue') &&
      code.includes('who_font="fonts/e2e-nvl-serif.otf"')
    ) break;
    await page.locator('.cm-content').click();
    await page.keyboard.press('PageDown');
    await page.waitForTimeout(300);
  }
  assert.ok(code.includes('style say_dialogue'), 'ADV style generated');
  assert.ok(code.includes('style nvl_dialogue'), 'NVL style generated');
  assert.ok(code.includes('font "fonts/e2e-adv-sans.otf"'));
  assert.ok(code.includes('font "fonts/e2e-nvl-serif.otf"'));
  assert.ok(code.includes('who_font="fonts/e2e-nvl-serif.otf"'));
  assert.ok(code.includes('what_color="#ffd166"'));
});

await step('画面图层时间轴、素材默认位置与左 / 中 / 右引擎预设', async () => {
  await nav('舞台');
  await page.locator('.stage-row').first().click();
  await page.waitForTimeout(400);
  await page.waitForFunction(() => !document.querySelector('.toast'), null, { timeout: 6000 }).catch(() => {});

  // 画面轨道按 Ren'Py 图层自上而下：UI 层 → master 立绘 → 舞台主背景
  const uiBox = await page.locator('.tl-clip[data-track^="ui:"]').first().boundingBox();
  const spriteBox = await page.locator('.tl-clip[data-track^="sprite:"]').first().boundingBox();
  const backgroundBox = await page.locator('.tl-clip[data-track="background"]').first().boundingBox();
  assert.ok(uiBox && spriteBox && backgroundBox, 'layered visual clips visible');
  assert.ok(uiBox.y < spriteBox.y, 'UI layer sits above master sprites');
  assert.ok(spriteBox.y < backgroundBox.y, 'master sprites sit above the main background');
  assert.ok((await page.locator('.tl-clip[data-track="background"]').first().innerText()).includes('背景 · 黄昏教室'));
  assert.ok((await page.locator('.tl-clip[data-track="background"]').first().getAttribute('class')).includes('is-locked'));

  // 选择演示立绘，把当前位置保存为素材默认位置；单独拖动事件不应改变默认值
  await seekRuler(6.6);
  const sprite = page.locator('img.stage-element[alt="明里 · 微笑"]').first();
  const box = await sprite.boundingBox();
  assert.ok(box, 'seed sprite visible');
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(250);
  assert.equal(await page.locator('.inspector .slider-value').nth(0).innerText(), '69%');
  assert.equal(await page.locator('.inspector .slider-value').nth(1).innerText(), '72%');
  await page.locator('[data-action="set-asset-default-position"]').click();
  await page.waitForTimeout(300);
  assert.match(await page.locator('.toast-msg').innerText(), /设为「明里 · 微笑」的默认位置/);

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 56, box.y + box.height / 2 + 18, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(350);
  assert.ok((await page.locator('.placement-default-box .field-hint').innerText()).includes('X 69% / Y 72%'));
  await page.locator('.topbar .icon-btn[aria-label^="撤销"]').click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.inspector .slider-value').nth(0).innerText(), '69%');

  // 从素材库插入同一素材：应使用保存的默认位置，事件仍为自定义模式
  await nav('素材库');
  await page.locator('.asset-card').filter({ hasText: '明里 · 微笑' }).first().click();
  await page.waitForTimeout(250);
  assert.ok((await page.locator('.asset-detail .field-hint-block').innerText()).includes('自定义中心点：X 69% / Y 72%'));
  await page.locator('.asset-detail .btn-primary').click();
  await page.waitForTimeout(500);
  assert.equal(await page.locator('.inspector .slider-value').nth(0).innerText(), '69%');
  assert.equal(await page.locator('.inspector .slider-value').nth(1).innerText(), '72%');
  assert.ok((await page.locator('.inspector').innerText()).includes('当前使用这个事件自己的 X / Y 中心点'));
  await page.keyboard.press('Delete');
  await page.waitForTimeout(300);

  // 素材默认切换为 Ren'Py 内建 at left；再次插入时应直接使用它
  await nav('素材库');
  await page.locator('.asset-card').filter({ hasText: '明里 · 微笑' }).first().click();
  const placementField = page.locator('.asset-detail .field').filter({ hasText: '默认摆放（新插入）' });
  await placementField.getByRole('tab', { name: '左', exact: true }).click();
  await page.waitForTimeout(250);
  assert.ok((await page.locator('.asset-detail .field-hint-block').innerText()).includes('Ren\'Py 引擎预设：左（at left）'));
  await page.locator('.asset-detail .btn-primary').click();
  await page.waitForTimeout(500);
  assert.ok((await page.locator('.inspector').innerText()).includes('导出使用 Ren\'Py 内建 at left'));

  await nav('脚本');
  await page.locator('.script-file-item').filter({ hasText: 'script.rpy' }).first().click();
  await page.waitForTimeout(350);
  const code = await readFullCode();
  assert.ok(code.includes('as sprite_akari_smile at left zorder 20'), 'generated script uses at left');

  await nav('舞台');
  await seekRuler(7.2);
  await page.waitForTimeout(300);
  await page.waitForFunction(() => !document.querySelector('.toast'), null, { timeout: 5000 }).catch(() => {});
  await shot('38-sprite-layers-default-placement');
});

await step('墨稿写作 App：灵感与手稿 → 导出 → 导入 StageLab（新建工程）', async () => {
  const writer = await context.newPage();
  writer.on('pageerror', (e) => pageErrors.push(`writer page: ${e.message}`));
  writer.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(`writer: ${m.text()}`);
  });
  await writer.setViewportSize({ width: 430, height: 900 });
  await writer.goto(new URL('writer/', BASE_URL).toString(), { waitUntil: 'networkidle' });
  await writer.waitForSelector('#new-project-btn', { timeout: 15000 });
  await writer.waitForTimeout(500);
  assert.ok((await writer.title()).includes('墨稿'), 'writer app title');

  // 新建项目 / 写一篇手稿
  await writer.locator('#new-project-btn').click();
  await writer.waitForSelector('#new-script-btn');
  await writer.locator('#project-title-input').fill('E2E 雨夜');
  await writer.locator('#project-title-input').blur();
  await writer.locator('#new-script-btn').click();
  await writer.waitForSelector('#script-text');
  await writer.locator('#script-title').fill('雨夜便利店');
  const writerText = [
    '【场景】雨夜便利店',
    '旁白：雨声敲在玻璃上，便利店的灯是整条街唯一亮着的东西。',
    '明里：你终于来了。',
    '我：嗯，路上有点堵。',
    '【选项】要怎么做？',
    '- 先买一杯热咖啡 -> 收银台前',
    '- 把伞递给她',
    '【场景】收银台前',
    '明里：谢谢。',
  ].join('\n');
  await writer.locator('#script-text').fill(writerText);
  await writer.waitForFunction(() => /已保存/.test(document.querySelector('[data-save-state]')?.textContent || ''), null, { timeout: 5000 });
  await writer.waitForTimeout(350);
  assert.match(await writer.locator('[data-editor-stats]').innerText(), /2 场/);
  await writer.screenshot({ path: path.join(SHOTS, '19-writer-editor.png') });

  // 格式帮助 → 生成灵感便签
  await writer.locator('[data-action="open-format-help"]').first().click();
  await writer.waitForSelector('.help-sheet');
  assert.ok((await writer.locator('.help-sheet').innerText()).includes('【场景】标题'));
  await writer.locator('[data-help-close]').click();
  assert.equal(await writer.locator('.help-sheet').count(), 0);

  await writer.locator('[data-action="back-to-scripts"]').click();
  await writer.waitForSelector('#new-script-btn');
  await writer.locator('[data-tab="notes"]').click();
  await writer.waitForSelector('#note-input');
  await writer.locator('#note-input').fill('E2E 灵感：雨夜便利店的开场画面。');
  await writer.locator('#note-add-btn').click();
  await writer.waitForSelector('.note-card');
  assert.equal(await writer.locator('.note-card').count(), 1);

  // 导出给 StageLab
  await writer.locator('[data-tab="export"]').click();
  await writer.waitForSelector('#export-stagewriter-btn');
  await writer.waitForTimeout(350);
  const draftDownloadPromise = writer.waitForEvent('download', { timeout: 15000 });
  await writer.locator('#export-stagewriter-btn').click();
  const draftDownload = await draftDownloadPromise;
  assert.match(draftDownload.suggestedFilename(), /E2E_雨夜\.stagewriter\.json$/);
  const draftPath = path.join(SHOTS, 'e2e-writer-draft.stagewriter.json');
  await draftDownload.saveAs(draftPath);
  const draftJson = JSON.parse(fs.readFileSync(draftPath, 'utf8'));
  assert.equal(draftJson.format, 'stagelab-writer');
  assert.equal(draftJson.version, 1);
  assert.equal(draftJson.project.name, 'E2E 雨夜');
  assert.equal(draftJson.project.scripts.length, 1);
  assert.ok(draftJson.project.scripts[0].text.includes('【场景】雨夜便利店'));
  assert.equal(draftJson.project.notes.length, 1);
  await writer.close();

  // 回到 StageLab：项目菜单 → 导入写作 App 剧稿
  await page.bringToFront();
  await page.locator('.project-chip').click();
  await page.waitForSelector('.project-menu');
  assert.ok((await page.locator('.project-menu').innerText()).includes('导入写作 App 剧稿'));
  await page.locator('.writer-file-input').setInputFiles(draftPath);
  await page.waitForSelector('.writer-import-modal');
  await page.waitForTimeout(450);
  const importText = await page.locator('.writer-import-modal').innerText();
  assert.ok(importText.includes('E2E 雨夜'));
  assert.ok(importText.includes('雨夜便利店'));
  assert.ok(importText.includes('同时把灵感便签保存为手写注释文件'));
  assert.ok(importText.includes('writer_notes.rpy'));
  // 切换追加模式时确认按钮文案，再切回新建
  await page.locator('[data-import-mode="append"]').click();
  await page.waitForTimeout(350);
  assert.ok((await page.locator('.writer-import-confirm').innerText()).includes('追加到当前工程'));
  assert.ok((await page.locator('.writer-import-meta').innerText()).includes('将追加 2 个舞台'));
  await page.locator('[data-import-mode="new"]').click();
  await page.waitForTimeout(350);
  assert.ok((await page.locator('.writer-import-confirm').innerText()).includes('创建新工程并导入'));
  await shot('20-writer-import-modal');

  await page.locator('.writer-import-confirm').click();
  await page.waitForTimeout(1200);
  assert.equal(await page.locator('.project-chip-name').innerText(), 'E2E 雨夜');
  assert.match(await page.locator('.preview-stage-name').innerText(), /雨夜便利店/);
  assert.equal(await page.locator('.stage-row').count(), 2);
  assert.equal(await page.locator('.timeline-foot b').first().innerText(), '4');
  await page.waitForTimeout(300);
  await shot('21-writer-imported-stage');

  // 灵感便签保存为 writer_notes.rpy；舞台 / 对白可在编辑器继续修改
  await nav('脚本');
  await page.waitForTimeout(450);
  assert.ok(await page.locator('.script-file-item').filter({ hasText: 'writer_notes.rpy' }).count() > 0);
  await page.locator('.script-file-item').filter({ hasText: 'writer_notes.rpy' }).click();
  await page.waitForTimeout(400);
  assert.ok((await page.locator('.cm-content').innerText()).includes('E2E 灵感：雨夜便利店的开场画面。'));
  await shot('22-writer-notes-script');
});

assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
const relevantConsoleErrors = consoleErrors.filter((e) => !e.includes('favicon') && !e.includes('[e2e-log-test]'));
assert.deepEqual(relevantConsoleErrors, [], `console errors: ${relevantConsoleErrors.join('; ')}`);

await browser.close();
console.log(`\nE2E passed: ${passed} steps. Screenshots in ${path.relative(process.cwd(), SHOTS)}.`);
