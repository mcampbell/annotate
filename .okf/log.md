# Update Log

## 2026-11-30
* **Creation**: [OCR tool](tools/ocr.md), key `o`, and [OCR with inlined Tesseract.js](decisions/ocr-tesseract.md). Also [tool hotkeys](decisions/tool-hotkeys.md), [single-file build](decisions/single-file-build.md), [build](modules/build.md), [overview](architecture/overview.md), and [Testing](testing.md).
* **Update**: [Tool contract](architecture/tool-contract.md) - optional `done(obj)`: a drag tool that marks a region and makes no object.
* **Update**: [Single-file build](modules/build.md) - `inline` fills data tags: `text/plain` as text, `application/gzip` as base64.

## 2026-11-24
* **Update**: [Style panel](modules/style-panel.md) - line style control (Solid or Dashed) for Box, Circle, Line, and Arrow, and `Annot.applyStroke`. The [tool contract](architecture/tool-contract.md) style gains `line`. Also [Box](tools/box.md), [Circle](tools/circle.md), [Line](tools/line.md), [Arrow](tools/arrow.md), [outline hit](decisions/outline-hit.md), and [Testing](testing.md).
* **Update**: [Style panel](modules/style-panel.md) - new custom property `annotColor`. A size change keeps the color of each selected object. Also in the [tool contract](architecture/tool-contract.md), [undo](modules/undo-redo.md), [overview](architecture/overview.md), and [Fabric 7 pitfalls](pitfalls/fabric-7.md).

## 2026-11-19
* **Update**: [Testing](testing.md) - fallow config and quality check.
* **Creation**: [Crop tool](tools/crop.md), key `x`, and [Crop by frame](decisions/crop-frame.md). [Clipboard export](modules/clipboard-export.md) copies only the area inside the frame.
* **Update**: [Testing](testing.md) - mutation check is now `npm run test:mutate` with entries in `test/mutations.js`.
* **Creation**: [Circle tool](tools/circle.md), key `c`, class type `Oval`.
* **Creation**: [Shift snaps while drawing](decisions/shift-snap.md). The [tool contract](architecture/tool-contract.md) gains an optional `snap(start, end)`.
* **Creation**: [Line tool](tools/line.md), key `l`. [Arrow](tools/arrow.md) now extends Line.

## 2026-10-21
* **Superseded**: [click-to-drop](decisions/click-to-drop.md) is deprecated, superseded by [drag-to-draw](decisions/drag-to-draw.md).
* **Creation**: Scaffolded the Annotate bundle with `okf_init.py` — see [getting started](getting-started.md).
