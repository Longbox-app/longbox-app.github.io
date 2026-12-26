// Taschenlampe beim Kartenscan: Knopf, Einschalten, gemerkt, Gerät ohne Licht. node e2e/torch.js
const { chromium } = require('playwright');
const { serve, URL } = require('./srv');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
(async () => {
  const br = await chromium.launch(); const errs = [];
  async function run(canTorch) {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
    await serve(ctx, { mock: 1 });
    await ctx.addInitScript(can => {
      window.__tl = [];
      if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: {} });
      navigator.mediaDevices.getUserMedia = async () => {
        const c = document.createElement('canvas'); c.width = 640; c.height = 480; const x = c.getContext('2d'); setInterval(() => { x.fillStyle = '#555'; x.fillRect(0, 0, 640, 480); }, 100);
        const st = c.captureStream(10), tr = st.getVideoTracks()[0]; let on = false;
        tr.getCapabilities = () => can ? { torch: true } : {};
        tr.getSettings = () => can ? { torch: on } : {};
        tr.applyConstraints = async c2 => { const v = c2.advanced[0].torch; window.__tl.push(v); if (!can) throw new Error('OverconstrainedError'); on = v; };
        return st;
      };
    }, canTorch);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL); await p.waitForTimeout(500);
    return { ctx, p };
  }
  let { ctx, p } = await run(true);
  await p.evaluate(() => { U.tab = 'kart'; render(); H.kscan(); }); await p.waitForTimeout(800);
  t(await p.locator('#ktorch').isVisible(), 'Licht-Knopf im Kamerabild');
  await p.locator('#ktorch').click(); await p.waitForTimeout(200);
  t(await p.evaluate(() => KC.on && window.__tl.at(-1) === true), 'Licht an');
  t(/Licht aus/.test(await p.locator('#ktorch').innerText()) && await p.locator('#ktorch.on').count() === 1, 'Knopf zeigt an');
  await p.locator('button[data-a="kvid"]').click(); await p.waitForTimeout(1000);
  t(await p.evaluate(() => KC.on && window.__tl.at(-1) === true) && await p.locator('#ktorch.on').count() === 1, 'Video-Scan: Licht bleibt an');
  await p.evaluate(() => { U.st = []; render(); }); await p.waitForTimeout(300);
  await p.evaluate(() => H.kscan()); await p.waitForTimeout(800);
  t(await p.evaluate(() => KC.on) && await p.locator('#ktorch.on').count() === 1, 'gemerkt: beim nächsten Scan wieder an');
  await p.locator('#ktorch').click(); await p.waitForTimeout(200);
  t(await p.evaluate(() => !KC.on && localStorage.getItem('longbox-torch') === '0'), 'Licht aus und gemerkt');
  await ctx.close();
  ({ ctx, p } = await run(false));
  await p.evaluate(() => { U.tab = 'kart'; render(); H.kscan(); }); await p.waitForTimeout(800);
  t(!(await p.locator('#ktorch').isVisible()), 'ohne Licht am Gerät kein Knopf');
  await ctx.close();
  t(!errs.length, 'keine JS-Fehler ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler'); await br.close(); process.exit(bad ? 1 : 0);
})();
