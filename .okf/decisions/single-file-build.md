---
type: Decision
title: "Single-file build"
description: "Ship one self-contained HTML file that opens from file://."
tags: [decision]
status: draft
generated: { by: claude-code/claude-opus-5-5, at: '2026-10-21T19:31:00Z' }
---

# Decision

`npm run build` inlines Fabric and all app scripts and CSS into `dist/annotate.html`. Deploy = copy the file, or host it on any static `https` host.

# Consequences

No server and no network at run time. See [build](/modules/build.md).

Since 2026-11-30 the file also holds Tesseract.js and its data for [OCR](/decisions/ocr-tesseract.md), in data tags. The file grew from about 0.3 MB to about 8.4 MB.
