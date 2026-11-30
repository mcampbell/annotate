# src/tools

## Overview

One file per annotation tool. Each file calls `Annot.registerTool(tool)` at load. `src/app.js` then adds a toolbar button and a key for the tool. The full contract is in `.okf/architecture/tool-contract.md`. Per-tool notes are in `.okf/tools/`.

## Interface

| File | Tool id | Key | Kind | Fabric class | Size sets |
|---|---|---|---|---|---|
| `box.js` | `box` | `b` | drag | `Box` (extends `fabric.Rect`) | stroke width |
| `arrow.js` | `arrow`, `line` | `a`, `l` | drag | `Arrow` (extends `Line`), `Line` (extends `fabric.Polyline`) | stroke width |
| `circle.js` | `circle` | `c` | drag | `Oval` (extends `fabric.Ellipse`) | stroke width |
| `text.js` | `text` | `t` | click | `fabric.IText` | font size (`12 + size * 4`) |
| `step.js` | `step` | `n` | click | `Step` (extends `fabric.Group`) | scale (`(size + 2) / 5`) |
| `crop.js` | `crop` | `x` | drag | `Crop` (extends `fabric.Rect`) | nothing |
| `blur.js` | `blur`, `pixelate` | `u`, `p` | drag | `Blur` (extends `fabric.Rect`) | strength |
| `ocr.js` | `ocr` | `o` | drag, with `done` | `fabric.Rect` (preview only) | nothing |

Each tool object has these fields: `id`, `label`, `key`, `create(point, style)`, `applyStyle(obj, style)`, and optional `drag(obj, start, end)`, `snap(start, end)`, `afterDrop(obj)`, and `done(obj)`. A drag tool with `done` makes no object: at mouse-up, `src/app.js` removes the preview and calls `done(obj)` with it. Nothing is selected, `object:modified` does not fire, and undo gets no step. `snap` returns a new end while Shift is down: `Annot.snapSquare` for Box, Circle, and Crop, `Annot.snapAngle` for Line and Arrow. `style` is `{ color, size, line }`, with `size` from 1 to 10 and `line` equal to `'solid'` or `'dashed'`. A tool with no outline ignores `line`.

## Invariants

- Each `key` is one lowercase character that no other tool uses. Select owns `v`. A duplicate key throws at load.
- A class type must not reuse a Fabric type that the app builds on. `step.js` uses `fabric.Circle`, so the Circle tool class is `Oval`.
- A custom class must call `fabric.classRegistry.setClass` and must set its defaults in its constructor, not in `create`. Undo rebuilds objects from JSON, so a flag set only in `create` is lost.
- `Box`, `Oval`, `Crop`, and `Line` set `perPixelTargetFind: true`. `Arrow` gets it from `Line`. A press inside a box goes to the active tool, not to the box.
- `Arrow` extends `Line` and adds only the head in `_render`. Put a default that both share in the `Line` constructor.
- `Blur` renders from `canvas.backgroundImage` in `_render`. It keeps `objectCaching: false`, so it re-renders live as it moves. It serializes `mode` and `strength` through `static customProperties`.
- `blur.js` shares one scratch canvas for all pixelate renders. This is safe only while rendering stays synchronous.
- `Step` hides its resize handles. Its scale comes from `size`, so a handle resize would snap back on the next size change.
- `applyStyle` must return `obj`.
- Box, Circle, Line, and Arrow use `Annot.applyStroke` from `src/style.js` for `create` and `applyStyle`. It sets color, stroke width, and the dash. The Arrow head is a fill, so it stays solid.
- A dashed outline hits only on its dashes (`perPixelTargetFind`). A press in a gap misses the object.
- `export.js` finds the crop frame by the tool id `'crop'`. Keep the id, or change both files.
- `Crop` keeps one frame: its `object:modified` listener removes the other frames in the same task, so undo records one step.
- The OCR tool makes no object. Its preview is a plain `fabric.Rect` that `src/app.js` removes at mouse-up, so it needs no custom class. It reads `canvas.backgroundImage` only: annotations are not in the OCR input.
- The OCR tool gets the text from `Annot.recognize` in `src/ocr.js`. Keep Tesseract out of this directory.
- To add a tool, add one file here and one `<script>` line in `index.html`. Script order sets the toolbar order.

## Side Effects

- Each file registers a toolbar button and a key through `Annot.registerTool`.
- `step.js` listens to `object:added` and `object:removed` on `Annot.canvas`. It renumbers every step by z-order.
- `crop.js` listens to `object:modified` on `Annot.canvas`. It removes each other crop frame when a frame commits.
- `ocr.js` writes text to the clipboard and sets the status line: `Reading text...`, then `Copied text: <first 60 characters>`, `No text found.`, or `OCR failed: <message>` (error).
- `text.js` listens to `text:editing:exited` on `Annot.canvas`. It removes text that is empty after trim, in a microtask.

## Verification

- Run: `npm run test:e2e`
