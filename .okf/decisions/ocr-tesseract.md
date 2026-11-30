---
type: Decision
title: "OCR with inlined Tesseract.js"
description: "OCR runs in the page from data in the one built file; no network, no large language model."
tags: [decision, ocr, build]
status: draft
generated: { by: claude-code/claude-fable-5-2, at: '2026-11-30T18:00:00Z' }
sources:
  - id: engine
    resource: "repo annotate: src/ocr.js"
    title: ocr.js
  - id: build
    resource: "repo annotate: build.js"
    title: build.js
  - id: tesseract
    resource: "repo annotate: node_modules/tesseract.js/src (version 7.0.0)"
    title: tesseract.js source
---

# Context

The owner asked for OCR with two limits: no local large language model, and no data offsite. The app is one HTML file that runs from `file://` with no server ([single-file build](/decisions/single-file-build.md)).

Options examined (2026-11-30): Chrome `TextDetector` (behind a flag, status not confirmed), ocrad.js (not checked), macOS Live Text (outside the app), and Tesseract.js. The owner chose Tesseract.js. Its English data is a 3 MB OCR model, not a language model.

# Decision

* Packages, exact pins: `tesseract.js@7.0.0`, `tesseract.js-core@7.0.0`, `@tesseract.js-data/eng@1.0.0`.
* `index.html` loads `tesseract.min.js` as a classic script. Three data tags hold the rest: `ocr-core` (`tesseract-core-simd-lstm.wasm.js`), `ocr-worker` (`worker.min.js`), and `ocr-eng` (`4.0.0_best_int/eng.traineddata.gz` as base64). [build.js](/modules/build.md) fills them.[^build]
* `src/ocr.js` is the only file that knows Tesseract. It adds `Annot.recognize(source)`, starts one worker on the first call, and keeps it.[^engine]
* One core build only: WebAssembly SIMD with the LSTM engine. Chrome and Edge support it. No fallback build (owner approved).
* OCR works only in the built file. In `index.html`, a browser does not load `src` for a data tag, so the tags are empty and `recognize` rejects (owner approved).

# How it loads on file://

A test proved each point in Chrome, offline, from `file://` (2026-11-30).

* `new Worker(blobUrl)` works when `workerBlobURL` is `false` and `workerPath` is a Blob URL.
* `importScripts` of a second Blob URL fails in that worker. So the Blob holds the core source, then `;`, then the worker source. The core defines `TesseractCore`, and the worker script then skips its import.[^tesseract]
* The worker fetches `langPath + '/eng.traineddata.gz'`. `langPath` is `data:application/gzip;base64,<data>#`. The `#` makes the suffix a fragment, and a `data:` URL fetch drops the fragment.[^engine]
* `cacheMethod: 'none'`: no IndexedDB.

# Faults in tesseract.js 7.0.0

* `langs` as `[{ code, data }]` loads the data but then fails: `initialize` joins `l.data`, not `l.code`, as the language name. The `data:` URL avoids this path.[^tesseract]
* A failed language load or init does not settle the `createWorker` promise. `src/ocr.js` passes `errorHandler` and rejects from it.[^tesseract]
* After such a failure the library also throws `Cannot read properties of undefined (reading 'resolve')` in the page. The e2e test for bad data clears that one error.

# Consequences

* `dist/annotate.html` is about 8.4 MB (was 0.3 MB).
* First OCR: about 0.2 s to start the worker. One line of text then takes about 0.1 s (measured on the owner's Mac, 2026-11-30).
* An upgrade of `tesseract.js` must run `test/e2e/s18-ocr.test.js`: the load method depends on worker internals (the `TesseractCore` check and the fetch path).

[^engine]: src/ocr.js
[^build]: build.js
[^tesseract]: node_modules/tesseract.js/src/worker-script/index.js, src/worker-script/browser/getCore.js, src/createWorker.js (7.0.0)
