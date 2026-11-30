const test = require('node:test');
const assert = require('node:assert/strict');
const { open, teardown, dragScene, clickScene, useTool, objects } = require('./helpers');

// Offline: OCR must run with no network.
let browser, page, errors;
test.beforeEach(async () => {
  ({ browser, page, errors } = await open({ offline: true }));
  await pasteText();
});
test.afterEach(() => teardown(browser, errors));

// A white 800 x 400 image with one text line near y = 70 and one near y = 170. The part below y = 230 is blank.
const LINES = ['Invoice 4711 is overdue', 'Renewal date 17 March'];
const LINE_1 = [20, 30, 780, 100];
const LINE_2 = [20, 130, 780, 200];
const BLANK = [20, 260, 780, 380];
const pasteText = async () => {
  await page.evaluate(async (lines) => {
    const c = Object.assign(document.createElement('canvas'), { width: 800, height: 400 });
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 800, 400);
    ctx.fillStyle = '#000';
    ctx.font = '32px Arial';
    lines.forEach((line, i) => ctx.fillText(line, 40, 70 + 100 * i));
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    const dt = new DataTransfer();
    dt.items.add(new File([blob], 'text.png', { type: 'image/png' }));
    document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
  }, LINES);
  await page.waitForFunction(() => Annot.canvas.backgroundImage?.width === 800);
};

const status = () => page.$eval('#status', (el) => ({ text: el.textContent, error: el.classList.contains('error') }));
const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
const setClipboard = (text) => page.evaluate((text) => navigator.clipboard.writeText(text), text);
// Drag the region, then wait for the result. The tool sets 'Reading text...' at mouse-up, so an old result is gone.
const ocr = async (region) => {
  await useTool(page, 'ocr');
  await dragScene(page, ...region);
  await page.waitForFunction(() => !document.getElementById('status').textContent.startsWith('Reading'));
};

test('a drag puts the text of the region on the clipboard and in the status line', async () => {
  await ocr(LINE_1);
  assert.equal(await clipboard(), LINES[0]);
  assert.deepEqual(await status(), { text: `Copied text: ${LINES[0]}`, error: false });
});

// Region 2 does not hold line 1: a result from the wrong offset, or from the whole image, would differ.
test('a drag reads only the region', async () => {
  await ocr(LINE_2);
  assert.equal(await clipboard(), LINES[1]);
});

test('a region with two lines gives both, and the status line joins them', async () => {
  await ocr([20, 30, 780, 200]);
  assert.equal(await clipboard(), LINES.join('\n'));
  assert.equal((await status()).text, `Copied text: ${LINES.join(' ')}`);
});

test('the status line shows only the start of a long text', async () => {
  await page.evaluate(() => (Annot.recognize = async () => 'word '.repeat(20)));
  await ocr(LINE_1);
  assert.equal((await status()).text, `Copied text: ${'word '.repeat(12)}...`);
  assert.equal(await clipboard(), 'word '.repeat(20).trim());
});

test('OCR reads the image, not the annotations', async () => {
  await page.fill('#color', '#000000');
  await useTool(page, 'text');
  await page.fill('#size', '10');
  await clickScene(page, 400, 320);
  await page.keyboard.type('ZEBRA');
  await page.keyboard.press('Escape');
  await page.evaluate(() => Annot.canvas.discardActiveObject());
  await ocr([20, 130, 780, 390]);
  assert.equal(await clipboard(), LINES[1]);
});

test('OCR leaves no object and adds no undo step', async () => {
  await useTool(page, 'box');
  await dragScene(page, 100, 240, 300, 360);
  await page.evaluate(() => Annot.canvas.discardActiveObject());
  await ocr(LINE_1);
  assert.equal((await objects(page)).length, 1);
  await page.keyboard.press('ControlOrMeta+z');
  await page.waitForFunction(() => !Annot.undoBusy());
  assert.deepEqual(await objects(page), []);
});

test('a blank region reports no text and leaves the clipboard', async () => {
  await setClipboard('kept');
  await ocr(BLANK);
  assert.deepEqual(await status(), { text: 'No text found.', error: false });
  assert.equal(await clipboard(), 'kept');
});

// index.html has empty data tags: the browser does not load them. Only the built file holds the OCR data.
test('a page with no OCR data says to use the built file', async () => {
  await setClipboard('kept');
  await page.evaluate(() => (document.getElementById('ocr-worker').textContent = ''));
  await ocr(LINE_1);
  assert.deepEqual(await status(), { text: 'OCR failed: no OCR data in this page. Use the built file: npm run build', error: true });
  assert.equal(await clipboard(), 'kept');
});

test('a failed OCR start reports the error, and the next drag works', async () => {
  await page.evaluate(() => {
    const real = Tesseract.createWorker;
    Tesseract.createWorker = () => {
      Tesseract.createWorker = real;
      return Promise.reject(new Error('no worker'));
    };
  });
  await ocr(LINE_1);
  assert.deepEqual(await status(), { text: 'OCR failed: no worker', error: true });
  await ocr(LINE_1);
  assert.equal(await clipboard(), LINES[0]);
});

// A flat drag has no area. Without the guard, the tool would draw a canvas of height 0.
test('a drag with no height reports no text', async () => {
  await setClipboard('kept');
  await ocr([20, 60, 780, 60]);
  assert.deepEqual(await status(), { text: 'No text found.', error: false });
  assert.equal(await clipboard(), 'kept');
});

// Tesseract does not settle its start promise when the language data is bad. The engine must still report it.
test('bad OCR data reports an error', async () => {
  await page.evaluate(() => (document.getElementById('ocr-eng').textContent = 'AAAA'));
  await ocr(LINE_1);
  const { text, error } = await status();
  assert.match(text, /^OCR failed: /);
  assert.equal(error, true);
  // tesseract.js 7.0.0 also throws in the page after a failed init ("reading 'resolve'"). The engine has reported the failure by then.
  errors.length = 0;
});

test('the status line shows a text of the limit length in full', async () => {
  const text = 'x'.repeat(60);
  await page.evaluate((text) => (Annot.recognize = async () => text), text);
  await ocr(LINE_1);
  assert.equal((await status()).text, `Copied text: ${text}`);
});
