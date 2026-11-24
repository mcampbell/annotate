const test = require('node:test');
const assert = require('node:assert/strict');
const { open, teardown, pasteImage, clickScene, dragRect, useTool } = require('./helpers');

let browser, page, errors;
test.beforeEach(async () => {
  ({ browser, page, errors } = await open());
  await pasteImage(page, 800, 600);
});
test.afterEach(() => teardown(browser, errors));

// Dash and gap are each 3 stroke widths.
const dashed = (size) => [size * 3, size * 3];
const setLine = (value) => page.selectOption('#line', value);
const control = () => page.$eval('#line', (el) => el.value);
const deselect = () => page.evaluate(() => Annot.canvas.discardActiveObject());
// Select in code: a click can land in a gap of a dashed outline.
const select = (...idx) =>
  page.evaluate((idx) => {
    const { canvas } = Annot;
    const found = idx.map((n) => canvas.getObjects()[n]);
    canvas.setActiveObject(found.length > 1 ? new fabric.ActiveSelection(found, { canvas }) : found[0]);
  }, idx);
const strokes = () => page.evaluate(() => Annot.canvas.getObjects().map((o) => [o.strokeWidth, o.strokeDashArray]));
// Pick the tool first: a size set under Select stores no tool size. Deselect last: the next setLine must not restyle this object.
const draw = async (tool, size, line, x, y) => {
  await useTool(page, tool);
  await page.fill('#size', String(size));
  await setLine(line);
  await dragRect(page, x, y);
  await deselect();
};
const settle = () => page.waitForFunction(() => !Annot.undoBusy());

// Sizes are primes in the slider range (1 to 10), so a dash from the wrong size shows.
for (const tool of ['box', 'circle', 'line', 'arrow'])
  test(`a new ${tool} takes the chosen line style, with a dash that follows its size`, async () => {
    await draw(tool, 7, 'dashed', 200, 150);
    await draw(tool, 5, 'solid', 500, 400);
    assert.deepEqual(await strokes(), [[7, dashed(7)], [5, null]]);
  });

test('a line style change restyles the selection and keeps each size', async () => {
  await draw('box', 3, 'solid', 200, 150);
  await draw('circle', 7, 'solid', 500, 400);
  await select(0, 1);
  await setLine('dashed');
  assert.deepEqual(await strokes(), [[3, dashed(3)], [7, dashed(7)]]);
  await setLine('solid');
  assert.deepEqual(await strokes(), [[3, null], [7, null]]);
});

// The control does not show a mixed selection's line styles, so a size or color change must not apply it to them.
test('a size change keeps each line style in a mixed selection and scales the dash', async () => {
  await draw('box', 3, 'dashed', 200, 150);
  await draw('circle', 3, 'solid', 500, 400);
  await select(0, 1);
  await page.fill('#size', '7');
  assert.deepEqual(await strokes(), [[7, dashed(7)], [7, null]]);
});

test('a color change keeps each line style in a mixed selection', async () => {
  await draw('line', 5, 'solid', 200, 150);
  await draw('arrow', 5, 'dashed', 500, 400);
  await select(0, 1);
  await page.fill('#color', '#00ff00');
  const found = await page.evaluate(() => Annot.canvas.getObjects().map((o) => [o.stroke, o.strokeDashArray]));
  assert.deepEqual(found, [['#00ff00', null], ['#00ff00', dashed(5)]]);
});

test('the control shows the line style of the selection, and the chosen style comes back on deselect', async () => {
  await draw('box', 3, 'dashed', 200, 150);
  await draw('circle', 3, 'solid', 500, 400);
  await select(0);
  assert.equal(await control(), 'dashed');
  await select(1);
  assert.equal(await control(), 'solid');
  await deselect();
  await setLine('dashed');
  await select(1);
  await deselect();
  assert.equal(await control(), 'dashed');
});

test('a mixed selection leaves the control', async () => {
  await draw('box', 3, 'solid', 200, 150);
  await draw('circle', 3, 'dashed', 500, 400);
  await setLine('solid');
  await select(0, 1);
  assert.equal(await control(), 'solid');
  await deselect();
  await setLine('dashed');
  await select(0, 1);
  assert.equal(await control(), 'dashed');
});

test('a line style change on a selection leaves the chosen style for new objects', async () => {
  await draw('box', 3, 'solid', 200, 150);
  await select(0);
  await setLine('dashed');
  await dragRect(page, 500, 400); // the press on empty canvas deselects, then draws
  assert.deepEqual(await strokes(), [[3, dashed(3)], [3, null]]);
});

test('undo reverts a line style change in one step, and redo restores it', async () => {
  await draw('box', 3, 'solid', 400, 300);
  await select(0);
  await setLine('dashed');
  await page.keyboard.press('ControlOrMeta+z');
  await settle();
  assert.deepEqual(await strokes(), [[3, null]]);
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await settle();
  assert.deepEqual(await strokes(), [[3, dashed(3)]]);
});

// The color input does not show the selection's color, so a line style change must not apply it.
test('a line style change keeps the color of the selected box', async () => {
  await page.fill('#color', '#00ff00');
  await draw('box', 3, 'solid', 400, 300);
  await page.fill('#color', '#0000ff');
  await select(0);
  await setLine('dashed');
  const found = await page.evaluate(() => Annot.canvas.getObjects().map((o) => [o.stroke, o.strokeDashArray]));
  assert.deepEqual(found, [['#00ff00', dashed(3)]]);
});

// Text has no outline: its tool must ignore the line style.
test('a line style change leaves a selected text object as it is', async () => {
  await page.fill('#color', '#00ff00');
  await useTool(page, 'text');
  await clickScene(page, 400, 300);
  await deselect();
  await page.fill('#color', '#0000ff');
  const text = () => page.evaluate(() => Annot.canvas.getObjects().map((o) => [o.fill, o.fontSize, o.stroke, o.strokeDashArray]));
  const before = await text();
  await select(0);
  await setLine('dashed');
  assert.equal(before[0][0], '#00ff00');
  assert.deepEqual(await text(), before);
});
