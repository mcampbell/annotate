# src

## Overview

Browser app code. Every file is a classic `<script>` IIFE that reads and extends one shared namespace, `globalThis.Annot`. All files share one Fabric canvas, `Annot.canvas`. `index.html` sets the load order: Fabric, Tesseract.js, `lib/*`, `app.js`, `input.js`, `style.js`, `export.js`, `undo.js`, `ocr.js`, then `tools/*`. A file can use only what earlier files put on `Annot`. Background: `.okf/architecture/overview.md`.

## Interface

- [lib](./lib/EGM.md): pure logic. `fitZoom`, `rectBetween`, `snapSquare`, `snapAngle`, `cropBounds`, `stepNumbers`, `history`.
- [tools](./tools/EGM.md): one file per tool. Box, Arrow, Line, Circle, Text, Step, Blur, Pixelate, Crop, OCR.
- `app.js` adds to `Annot`:
  - `canvas`: the one `fabric.Canvas`.
  - `tools`: map of tool id to tool object.
  - `registerTool(tool)`: adds a tool, its button, and its key.
  - `loadImage(blob)`: sets the image as `canvas.backgroundImage` and zooms to fit.
  - `activeTool()`: the active tool id, or `null` for Select.
  - `status(msg, isError)`: sets the status line.
  - `isTyping(e)`: true while the user edits text.
- `style.js` adds `Annot.style()`. It returns `{ color, size, line }` from the panel. `line` is `'solid'` or `'dashed'`.
- `style.js` adds `Annot.applyStroke(obj, style)`. It sets `stroke`, `strokeWidth`, and `strokeDashArray` (dash and gap of 3 stroke widths each, or `null` for solid) and returns `obj`. Box, Circle, Line, and Arrow use it as `applyStyle`, and read it at load, so `style.js` must load before `tools/*`.
- `export.js` adds `Annot.toCanvas()`. It returns the image and annotations at natural image size. With a crop frame (an object with `annotTool` equal to `'crop'`), it returns only the area inside the frame, clamped to the image, and hides the frame while it renders. It throws `the crop frame is off the image` when the frame does not overlap the image.
- `undo.js` adds `Annot.undoBusy()`. It is true while a restore runs.
- `ocr.js` adds `Annot.recognize(source)`. It returns a promise of the text that Tesseract reads in `source` (a canvas element). It is the only file that uses the global `Tesseract` and the data tags `#ocr-core`, `#ocr-worker`, and `#ocr-eng`. With empty data tags (`index.html` unbuilt), it rejects with `no OCR data in this page. Use the built file: npm run build`.
- `input.js` adds nothing. It calls `Annot.loadImage` for paste, the Open button, and drag-drop.
- `app.css`: page styles.

## Invariants

- Do not use ES modules. Chrome blocks them on `file://`.
- Scene coordinates equal image pixels. The image sits at scene (0, 0) at natural size. Only the canvas zoom changes.
- `app.js` sets `fabric.BaseFabricObject.customProperties = ['annotTool', 'annotSize', 'annotColor']`. Every object keeps its tool id, size, and color in undo snapshots.
- With a selection, an input changes only its own property. `style.js` takes the others from `annotSize`, `annotColor`, and `strokeDashArray` of each object, not from the panel. Each input `id` equals its style key.
- While a drag draws, Shift passes the end through the tool's optional `snap`. A Shift press or release mid-drag redraws the preview. The 5 screen px short-drag check uses the raw mouse distance.
- A drag tool preview has `excludeFromExport: true`, so undo snapshots skip it until mouse-up commits it. A drag under 5 screen px makes nothing.
- For a tool with `done`, mouse-up does not commit. It removes the preview and calls `tool.done(obj)`. The preview keeps `excludeFromExport: true`, so undo never sees it.
- Undo snapshots hold the objects only, not the background image. A new image resets the history.
- Undo records one snapshot per task (microtask batch), so a multi-object change is one undo step.
- The line style of an object is its `strokeDashArray`: set means dashed. There is no custom property for it. Fabric serializes it, so undo keeps it.
- The panel keeps one chosen line style for all tools. A selection shows its own line style in `#line`. `selection:cleared` puts the chosen style back. A change with a selection does not change the chosen style.
- One slider drag or one wheel spin is one undo step. `style.js` commits on `change`, and commits a pending wheel spin before a press or an undo key.
- `loadImage` ignores a decode result if a newer load has started.
- `ocr.js` starts one Tesseract worker on the first `recognize` call and keeps it. A failed start is not kept: the next call starts again.
- The OCR worker is one Blob that holds the core source, then the worker source. `importScripts` of a second Blob URL fails on `file://`.
- OCR must not use the network: no CDN path, `cacheMethod: 'none'`, and the language data comes from a `data:` URL.

## Side Effects

- DOM: reads and writes `#canvas`, `#tools`, `#status`, `#stage`, `#color`, `#size`, `#line`, `#ocr-core`, `#ocr-worker`, `#ocr-eng` (read only), `#copy`, `#open`, `#file`, and `body.loaded`.
- Global listeners on `document` and `window`: `keydown` (Delete, tool keys, undo and redo, Shift snap redraw), `keyup` (Shift snap redraw), `paste`, `dragover`, `drop`.
- Custom canvas events: `annot:loaded` (after an image loads) and `annot:tool` (after a tool change).
- Clipboard: `export.js` writes a PNG with `navigator.clipboard.write`. `tools/ocr.js` writes text with `navigator.clipboard.writeText`.
- Worker: `ocr.js` makes one Web Worker from a Blob URL and does not stop it.
- Object URLs: `loadImage` creates one per load and revokes it.

## Verification

- Run: `npm test`
- Run: `npm run test:e2e`
