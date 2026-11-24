// Color/size/line panel. Applies to new objects and to the current selection.
(function (Annot) {
  const color = document.getElementById('color');
  const size = document.getElementById('size');
  const line = document.getElementById('line');

  Annot.style = () => ({ color: color.value, size: Number(size.value), line: line.value });

  // An object's line style is its strokeDashArray: Fabric serializes it, so undo keeps it.
  const lineOf = (obj) => (obj.strokeDashArray ? 'dashed' : 'solid');
  // Stroke for Box, Circle, Line, and Arrow. Dash and gap are each 3 stroke widths, so they scale with the size.
  // shortcut: a press in a gap misses the object (perPixelTargetFind), upgrade if dashed objects are hard to select.
  Annot.applyStroke = (obj, { color, size, line }) =>
    obj.set({ stroke: color, strokeWidth: size, strokeDashArray: line === 'dashed' ? [size * 3, size * 3] : null });

  // Live preview on input. Commit on change, so one slider drag is one undo step.
  const applyToSelection = (e) => {
    const { canvas, tools } = Annot;
    const panel = Annot.style();
    canvas.getActiveObjects().forEach((obj) => {
      // Only the changed input changes the object: the panel shows neither its color nor a mixed selection's sizes or line styles.
      // Each input id is its style key.
      const style = { color: obj.annotColor ?? panel.color, size: obj.annotSize ?? panel.size, line: lineOf(obj), [e.target.id]: panel[e.target.id] };
      tools[obj.annotTool]?.applyStyle(obj, style);
      obj.annotColor = style.color;
      obj.annotSize = style.size;
      obj.setCoords();
    });
    canvas.requestRenderAll();
  };
  // Show the selection's size. Set the value only: an input event would restyle it.
  const showSize = () => {
    const found = new Set(Annot.canvas.getActiveObjects().map((obj) => obj.annotSize));
    if (found.size === 1 && !found.has(undefined)) size.value = [...found][0];
  };
  Annot.canvas.on({ 'selection:created': showSize, 'selection:updated': showSize });

  // Each drawing tool keeps its own size until reload. Editing a selection changes only the objects.
  const sizes = {};
  const showToolSize = () => {
    const id = Annot.activeTool();
    if (id) size.value = sizes[id] ?? size.defaultValue;
  };
  size.addEventListener('input', () => {
    const id = Annot.activeTool();
    if (id && !Annot.canvas.getActiveObjects().length) sizes[id] = size.value;
  });
  Annot.canvas.on('annot:tool', () => {
    if (!Annot.canvas.getActiveObjects().length) showToolSize();
  });
  Annot.canvas.on('selection:cleared', showToolSize);

  // One line style for all tools. A selection shows its own style, and the chosen style comes back when it clears.
  let chosen = line.value;
  line.addEventListener('input', () => {
    if (!Annot.canvas.getActiveObjects().length) chosen = line.value;
  });
  const showLine = () => {
    const found = new Set(Annot.canvas.getActiveObjects().map(lineOf));
    if (found.size === 1) line.value = [...found][0];
  };
  Annot.canvas.on({ 'selection:created': showLine, 'selection:updated': showLine, 'selection:cleared': () => (line.value = chosen) });

  const commit = () => Annot.canvas.getActiveObjects().forEach((target) => Annot.canvas.fire('object:modified', { target }));
  [color, size, line].forEach((input) => {
    input.addEventListener('input', applyToSelection);
    input.addEventListener('change', commit);
  });

  // Wheel steps the slider as if dragged: selection wins, else the active tool, else nothing.
  const STEP_PX = 100;
  const IDLE_MS = 300;
  let acc = 0;
  let idle;
  // One spin is one undo step: commit once the wheel stops.
  const commitWheel = () => {
    clearTimeout(idle);
    idle = undefined;
    acc = 0;
    size.dispatchEvent(new Event('change'));
  };
  const resetLater = () => {
    clearTimeout(idle);
    idle = setTimeout(commitWheel, IDLE_MS);
  };
  // A press can change the selection: commit a pending spin first, while its objects are still selected.
  Annot.canvas.on('mouse:down:before', () => {
    if (idle) commitWheel();
  });
  // Capture phase: commit a pending spin before undo.js handles the same key, so undo reverts the spin.
  document.addEventListener('keydown', (e) => {
    if (idle && (e.metaKey || e.ctrlKey) && ['z', 'y'].includes(e.key.toLowerCase())) commitWheel();
  }, { capture: true });
  document.getElementById('stage').addEventListener('wheel', (e) => {
    if (e.ctrlKey || (!Annot.canvas.getActiveObjects().length && !Annot.activeTool())) return;
    e.preventDefault();
    // A mouse notch reports wheelDeltaY in multiples of 120: one step per event. A trackpad adds up.
    acc += e.deltaY;
    const notch = e.wheelDeltaY && e.wheelDeltaY % 120 === 0;
    const steps = notch ? 1 : Math.trunc(Math.abs(acc) / STEP_PX);
    if (!steps) return resetLater();
    const up = (notch ? e.deltaY : acc) < 0;
    acc = notch ? 0 : acc % STEP_PX;
    size[up ? 'stepUp' : 'stepDown'](steps);
    size.dispatchEvent(new Event('input'));
    resetLater();
  }, { passive: false });
})(globalThis.Annot ??= {});
