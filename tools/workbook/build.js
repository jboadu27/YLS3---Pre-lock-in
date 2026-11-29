// Renders workbook.html to PDF, then adds named fillable fields over the drawn boxes.
// Fonts: point FONTDIR at a local copy of @fontsource/plus-jakarta-sans/files. Fields are named to match the app's PDF parser.
// Usage: node build.js <out.pdf> [filled-sample.pdf]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');
const req = createRequire('/home/claude/yls3---pre-lock-in/package.json');
const { PDFDocument, StandardFonts, rgb } = req('pdf-lib');

const DIR = __dirname;
const FONTDIR = 'file://' + path.resolve(DIR, '../shots/node_modules/@fontsource/plus-jakarta-sans/files');
const LOGO = 'file:///home/claude/yls3---pre-lock-in/yenko-logo.png';

const LIST = [
  ['product', 'Product or app'],
  ['events', 'Events'],
  ['content', 'Content'],
  ['website', 'Website'],
  ['team', 'Team or co-founder'],
  ['partnerships', 'Partnerships'],
  ['revenue', 'Revenue or sales'],
  ['community', 'Community'],
  ['own1', null],
  ['own2', null],
];
const REAL = ['started', 'wanted', 'new'];

const listRows = LIST.map(([key, label]) => {
  const first = label
    ? `<span>${label}</span>`
    : `<span class="own">My own<span class="ownbox" data-field="listOwnName${key.slice(-1)}" data-kind="text"></span></span>`;
  const cells = REAL.map((v) => `<span class="c"><span class="tick rd" data-field="list.${key}" data-kind="radio" data-value="${v}"></span></span>`).join('');
  return `<div class="lrow">${first}${cells}</div>`;
}).join('\n');

(async () => {
  const [, , outPath, samplePath] = process.argv;
  let html = fs.readFileSync(path.join(DIR, 'workbook.html'), 'utf8')
    .replaceAll('FONTDIR', FONTDIR)
    .replaceAll('LOGO', LOGO)
    .replace('<!-- LISTROWS -->', listRows);
  const tmpHtml = path.join(DIR, '_render.html');
  fs.writeFileSync(tmpHtml, html);

  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('file://' + tmpHtml);
  await page.evaluate(() => document.fonts.ready);
  const layout = await page.evaluate(() => {
    const pages = [...document.querySelectorAll('.page')];
    return pages.map((p) => {
      const pr = p.getBoundingClientRect();
      const fields = [...p.querySelectorAll('[data-field]')].map((el) => {
        const r = el.getBoundingClientRect();
        return {
          name: el.dataset.field, kind: el.dataset.kind, value: el.dataset.value || null, multi: !!el.dataset.multi,
          x: r.left - pr.left, y: r.top - pr.top, w: r.width, h: r.height,
        };
      });
      return { w: pr.width, h: pr.height, fields };
    });
  });
  const pdfBytes = await page.pdf({ format: 'A4', printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
  await browser.close();

  const doc = await PDFDocument.load(pdfBytes);
  doc.setTitle('YLS3 Pre-Lock In Workbook');
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const form = doc.getForm();
  const radios = {};
  const teal = rgb(16 / 255, 120 / 255, 139 / 255);

  layout.forEach((lp, i) => {
    const pdfPage = doc.getPage(i);
    const { width: PW, height: PH } = pdfPage.getSize();
    const s = PW / lp.w;
    for (const f of lp.fields) {
      const x = f.x * s, w = f.w * s, h = f.h * s, y = PH - (f.y + f.h) * s;
      if (f.kind === 'text') {
        const tf = form.createTextField(f.name);
        if (f.multi) tf.enableMultiline();
        tf.addToPage(pdfPage, { x: x + 4, y: y + 2, width: w - 8, height: h - 4, borderWidth: 0, font });
        tf.setFontSize(f.multi ? 9.5 : 10);
      } else if (f.kind === 'check') {
        const cb = form.createCheckBox(f.name);
        cb.addToPage(pdfPage, { x, y, width: w, height: h, borderWidth: 1, borderColor: teal, backgroundColor: rgb(1, 1, 1), textColor: teal });
      } else if (f.kind === 'radio') {
        const rg = radios[f.name] || (radios[f.name] = form.createRadioGroup(f.name));
        rg.addOptionToPage(f.value, pdfPage, { x, y, width: w, height: h, borderWidth: 1, borderColor: teal, backgroundColor: rgb(1, 1, 1), textColor: teal });
      }
    }
  });
  form.updateFieldAppearances(font);
  fs.writeFileSync(outPath, await doc.save());
  const counts = layout.map((p) => p.fields.length);
  console.log('pages', layout.length, 'widgets per page', counts.join('/'), 'fields', form.getFields().length);

  if (samplePath) {
    const filled = await PDFDocument.load(fs.readFileSync(outPath));
    const f2 = filled.getForm();
    const t = (n, v) => f2.getTextField(n).setText(v);
    t('name', 'Jonathan');
    t('industry', 'Tech and Software');
    f2.getRadioGroup('stage').select('testing');
    t('building', 'Yenko, an app and community that helps early-stage founders and creatives turn their ideas into structured, actionable roadmaps');
    ['shipped', 'network'].forEach((v) => f2.getCheckBox(`wins.${v}`).check());
    t('winsStory', 'Ran two Lab Sessions for 30+ founders, spoke on my first panel at the Founders Room and showcased the app to 50+ students at KCL. Building in public opened most of the doors this year.');
    ['time', 'priorities'].forEach((v) => f2.getCheckBox(`struggles.${v}`).check());
    t('strugglesStory', 'Balancing a 9-5 with events, the app and content meant the app kept slipping down the list. YLS2 was so detailed that I burnt out afterwards.');
    f2.getRadioGroup('surprise').select('better-than-expected');
    t('surpriseStory', 'I thought the app would be the main draw, but actually the events and community drove most of our growth and opportunities.');
    ['audience', 'network', 'skills'].forEach((v) => f2.getCheckBox(`fuel.${v}`).check());
    f2.getRadioGroup('energy').select('3');
    f2.getRadioGroup('hours').select('5-10');
    f2.getRadioGroup('list.product').select('started');
    f2.getRadioGroup('list.events').select('started');
    f2.getRadioGroup('list.content').select('started');
    f2.getRadioGroup('list.website').select('started');
    f2.getRadioGroup('list.partnerships').select('started');
    f2.getRadioGroup('list.team').select('wanted');
    t('listOwnName1', 'Speaking at events');
    f2.getRadioGroup('list.own1').select('new');
    ['faith', 'job'].forEach((v) => f2.getCheckBox(`outside.${v}`).check());
    t('focusRefined', '20 founders actively using the Yenko app, with 3 updates shipped from their feedback, using our events as the feedback engine');
    t('assumptionText', 'Founders will come back to the app between events if it gives them something genuinely useful each week');
    f2.updateFieldAppearances(font);
    fs.writeFileSync(samplePath, await filled.save());
    console.log('sample written');
  }
})().catch((e) => { console.error(e); process.exit(1); });
