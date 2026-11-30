const test = require('node:test');
const assert = require('node:assert/strict');
const { open, teardown, pasteImage, toScreen, clickScene, dragScene, useTool, objects, near } = require('./helpers');

let browser, page, errors;
test.beforeEach(async () => ({ browser, page, errors } = await open()));
test.afterEach(() => teardown(browser, errors));

const geometry = () =>
  page.evaluate(() => Annot.canvas.getObjects().map((o) => ({ left: o.left, top: o.top, w: o.width * o.scaleX, h: o.height * o.scaleY })));
const assertRect = async ({ left, top, w, h }) => {
  const gs = await geometry();
  assert.equal(gs.length, 1);
  const [g] = gs;
  near(g.left, left, 'left'); near(g.top, top, 'top'); near(g.w, w, 'width'); near(g.h, h, 'height');
};

for (const tool of ['box', 'blur', 'pixelate']) {
  test(`${tool} spans the drag corners`, async () => {
    await pasteImage(page);
    await useTool(page, tool);
    await dragScene(page, 100, 100, 400, 300);
    await assertRect({ left: 250, top: 200, w: 300, h: 200 });
  });
}

test('reverse drag gives the same rect', async () => {
  await pasteImage(page);
  await useTool(page, 'box');
  await dragScene(page, 400, 300, 100, 100);
  await assertRect({ left: 250, top: 200, w: 300, h: 200 });
});

test('arrow foot is the drag start, tip is the drag end', async () => {
  await pasteImage(page);
  await useTool(page, 'arrow');
  await dragScene(page, 100, 500, 400, 200);
  const [foot, tip] = await page.evaluate(() => {
    const o = Annot.canvas.getObjects()[0];
    const m = o.calcTransformMatrix();
    return o.points.map((p) => fabric.util.transformPoint(new fabric.Point(p.x - o.pathOffset.x, p.y - o.pathOffset.y), m));
  });
  near(foot.x, 100, 'foot x'); near(foot.y, 500, 'foot y');
  near(tip.x, 400, 'tip x'); near(tip.y, 200, 'tip y');
});

test('object shows while dragging', async () => {
  await pasteImage(page);
  await useTool(page, 'box');
  await page.mouse.move(...(await toScreen(page, 100, 100)));
  await page.mouse.down();
  await page.mouse.move(...(await toScreen(page, 300, 300)), { steps: 3 });
  assert.equal((await objects(page)).length, 1);
  await page.mouse.up();
});

test('plain click with a drag tool makes nothing and no undo step', async () => {
  await pasteImage(page);
  await useTool(page, 'box');
  await dragScene(page, 100, 100, 400, 300);
  await clickScene(page, 1200, 800);
  assert.equal((await objects(page)).length, 1);
  await page.keyboard.press('ControlOrMeta+z');
  await page.waitForFunction(() => !Annot.undoBusy());
  assert.equal((await objects(page)).length, 0, 'one undo removes the dragged box');
});

test('a drag is one undo step', async () => {
  await pasteImage(page);
  await useTool(page, 'arrow');
  await dragScene(page, 100, 500, 400, 200);
  await page.keyboard.press('ControlOrMeta+z');
  await page.waitForFunction(() => !Annot.undoBusy());
  assert.equal((await objects(page)).length, 0);
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await page.waitForFunction(() => Annot.canvas.getObjects().length === 1);
});

test('dragged object ends selected', async () => {
  await pasteImage(page);
  await useTool(page, 'box');
  await dragScene(page, 100, 100, 400, 300);
  assert.equal(await page.evaluate(() => Annot.canvas.getActiveObject()?.annotTool), 'box');
});

// Press and move without release: a drag in progress.
async function startDrag(x1, y1, x2, y2) {
  await page.mouse.move(...(await toScreen(page, x1, y1)));
  await page.mouse.down();
  await page.mouse.move(...(await toScreen(page, x2, y2)), { steps: 3 });
}

test('touchcancel drops the drag in progress', async () => {
  await pasteImage(page);
  await useTool(page, 'box');
  await startDrag(100, 100, 400, 300);
  await page.evaluate(() => Annot.canvas.upperCanvasEl.dispatchEvent(new Event('touchcancel')));
  await page.mouse.up();
  assert.deepEqual(await objects(page), []);
});

test('a press with a stale drag (lost mouse-up) drops the stale preview', async () => {
  await pasteImage(page);
  await useTool(page, 'box');
  await page.evaluate(() => {
    const press = (x, y) => Annot.canvas.fire('mouse:down', { e: { button: 0 }, scenePoint: new fabric.Point(x, y) });
    press(100, 100); // its mouse-up is lost
    press(500, 500);
    Annot.canvas.fire('mouse:up', { e: {}, scenePoint: new fabric.Point(800, 700) });
  });
  await assertRect({ left: 650, top: 600, w: 300, h: 200 });
});

test('undo during a drag leaves no ghost object', async () => {
  await pasteImage(page);
  await useTool(page, 'box');
  await dragScene(page, 100, 100, 400, 300);
  await startDrag(1000, 600, 1400, 900);
  await page.keyboard.press('ControlOrMeta+z');
  await page.waitForFunction(() => !Annot.undoBusy());
  await page.mouse.up();
  assert.deepEqual(await objects(page), []);
  assert.equal(await page.evaluate(() => Annot.canvas.getActiveObject()), undefined);
});

// A tool with `done` marks a region and makes no object (the OCR tool uses this). The probe records each call
// and each event that a commit would fire.
const useProbe = async () => {
  await page.evaluate(() => {
    window.probe = { done: [], events: [] };
    Annot.registerTool({
      id: 'probe',
      label: 'Probe',
      key: 'q',
      create: () => new fabric.Rect({ fill: 'rgba(0, 0, 0, 0.2)' }),
      drag: (obj, start, end) => obj.set(Annot.rectBetween(start, end)),
      applyStyle: (obj) => obj,
      done: ({ left, top, width, height }) => window.probe.done.push({ left, top, width, height }),
    });
    ['object:modified', 'selection:created'].forEach((name) => Annot.canvas.on(name, () => window.probe.events.push(name)));
  });
  await useTool(page, 'probe');
};
const probe = () => page.evaluate(() => window.probe);

test('a drag with a done tool reports the region and makes no object', async () => {
  await pasteImage(page);
  await useProbe();
  await dragScene(page, 100, 100, 400, 300);
  const { done, events } = await probe();
  assert.equal(done.length, 1);
  near(done[0].left, 250, 'left'); near(done[0].top, 200, 'top'); near(done[0].width, 300, 'width'); near(done[0].height, 200, 'height');
  assert.deepEqual(events, []);
  assert.deepEqual(await objects(page), []);
});

test('a drag with a done tool adds no undo step', async () => {
  await pasteImage(page);
  await useTool(page, 'box');
  await dragScene(page, 100, 100, 400, 300);
  await page.evaluate(() => Annot.canvas.discardActiveObject());
  await useProbe();
  await dragScene(page, 1000, 600, 1400, 900);
  await page.keyboard.press('ControlOrMeta+z');
  await page.waitForFunction(() => !Annot.undoBusy());
  assert.deepEqual(await objects(page), []); // one undo removed the box: the probe drag was not a step
});

test('a short drag with a done tool does not call done', async () => {
  await pasteImage(page);
  await useProbe();
  await dragScene(page, 100, 100, 104, 102);
  assert.deepEqual((await probe()).done, []);
  assert.deepEqual(await objects(page), []);
});
