---
type: Annotation Tool
title: "OCR tool"
description: "Drag a region; the English text of the image inside it goes to the clipboard. Makes no object."
tags: [tool, ocr]
status: draft
generated: { by: claude-code/claude-fable-5-2, at: '2026-11-30T18:00:00Z' }
sources:
  - id: src
    resource: "repo annotate: src/tools/ocr.js"
    title: tools/ocr.js
  - id: engine
    resource: "repo annotate: src/ocr.js"
    title: ocr.js
---

# Overview

Tool id `ocr`, label `OCR`, key `o`. A drag tool with `done` ([tool contract](/architecture/tool-contract.md)): the preview is a plain `fabric.Rect` with a translucent fill, and `app.js` removes it at mouse-up. So OCR leaves no object, selects nothing, and adds no [undo](/modules/undo-redo.md) step.[^src]

`done` takes the preview rect (center origin), clamps it to the image with `Annot.cropBounds`, and draws that part of `canvas.backgroundImage` on a new canvas element at natural size. Scene coordinates equal image pixels, so no zoom math is necessary. Annotations are not in the input: the owner wants the text of the image only.[^src]

`Annot.recognize(source)` in `src/ocr.js` returns the text ([decision](/decisions/ocr-tesseract.md)). The tool trims it and writes it with `navigator.clipboard.writeText`.[^engine]

# Status line

* `Reading text...` at mouse-up.
* `Copied text: <text>`: line breaks show as spaces, and a text longer than 60 characters shows its first 60 and `...`. The clipboard gets the full text with its line breaks.
* `No text found.`: the text is empty, or the rect has no area on the image (a flat drag). The clipboard does not change.
* `OCR failed: <message>` as an error. In `index.html` (not built) the message is `no OCR data in this page. Use the built file: npm run build`.

# Limits

* English only. No upscale: 11 px text read correctly at 1x in a test (2026-11-30).
* Not tested: a long OCR run (more than about 5 s). Chrome can then refuse the clipboard write for lack of a recent user action. The tool would show `OCR failed`.

See the [tool contract](/architecture/tool-contract.md).

[^src]: src/tools/ocr.js
[^engine]: src/ocr.js
