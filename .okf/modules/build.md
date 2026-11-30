---
type: Build Script
title: "Single-file build"
description: "build.js inlines every local script and stylesheet into dist/annotate.html."
tags: [module]
status: draft
generated: { by: claude-code/claude-opus-5-5, at: '2026-10-21T19:31:00Z' }
sources:
  - id: src
    resource: "repo annotate: build.js"
    title: build.js
---

# Overview

`inline(html, read)` replaces `<script src="...">` and `<link rel="stylesheet" href="...">` with file contents, escaping `</script` inside code.[^src] It throws `not inlined: <tag>` if any local script or stylesheet tag remains, so the build never ships a file that breaks on `file://`. 

Data tags (added 2026-11-30) hold a file as inert text that the page reads by `id`. The `type` sets the encoding: `<script type="text/plain" id src>` gets the file text with `</script` escaped, and `<script type="application/gzip" id src>` gets the file bytes as base64. The tag keeps `type` and `id`. `inline` passes the encoding to `read` as a second argument. A browser does not load `src` for these types, so a data tag is empty when `index.html` runs unbuilt.[^src]

Output: `dist/annotate.html` (about 8.4 MB: about 8 MB of OCR data in three data tags, the rest mostly Fabric). See [single-file build](/decisions/single-file-build.md).

[^src]: build.js
