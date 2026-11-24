---
type: Module
title: "Style panel"
description: "Color, size, and line style inputs that style new objects and the selection."
tags: [module]
status: draft
generated: { by: claude-code/claude-opus-5-5, at: '2026-10-22T20:35:00Z' }
sources:
  - id: src
    resource: "repo annotate: src/style.js"
    title: src/style.js
---

# Overview

`Annot.style()` returns `{ color, size, line }` for new objects. `line` is `solid` or `dashed`.[^src] On `input`, the panel applies the style to the selection live. On `change`, it fires `object:modified` once per selected object, so one slider drag is one [undo](/modules/undo-redo.md) step.

[^src]: src/style.js

# Size sources

The slider is the one store of the current size. Three things set it:

* **Selection** (`selection:created`, `selection:updated`): if every selected object has one `annotSize`, the slider shows it, with no `input` event, so nothing restyles. Mixed sizes leave the slider.[^src]
* **Active tool** (`annot:tool`, fired by `selectTool` in `app.js`; and `selection:cleared`): with nothing selected, the slider shows the tool's own size from an in-memory map. Every tool starts at the slider default (3). The map resets on reload. Select has no size.[^src]
* **User** (drag or wheel): an `input` with nothing selected stores the size for the active tool. With a selection, it changes only the selected objects.

`annotSize` is a serialized custom property (`fabric.BaseFabricObject.customProperties` in `app.js`), so [undo](/modules/undo-redo.md) keeps it. It records the last size set on the object, because some size maps lose data (Step size sets `scale`, which a resize handle also changes).

# Selection edits

With a selection, an input changes only its own property. `applyToSelection` builds the style of each object from its `annotColor`, `annotSize`, and line style (`strokeDashArray`), then replaces the key of the input that changed (each input `id` equals its style key).[^src] The panel shows neither the color of the selection nor the sizes of a mixed selection, so the panel value of the other input must not reach the object. `annotColor` is a serialized custom property, as `annotSize` is. `app.js` sets both on create.

# Line style

A native `<select id="line">` with **Solid** and **Dashed** (owner decision, 2026-11-24).[^src] It applies to Box, Circle, Line, and Arrow. Text, Step, Blur, Pixelate, and Crop ignore it.

* `Annot.applyStroke(obj, style)` sets `stroke`, `strokeWidth`, and `strokeDashArray`. Dashed is a dash and a gap of 3 stroke widths each, so the dash follows the size. Solid is `null`. The four tools use it as `applyStyle`, and read it at load, so `style.js` loads before the tools.
* The store of an object's line style is its `strokeDashArray`. There is no custom property: Fabric serializes it, so [undo](/modules/undo-redo.md) keeps it.
* One chosen style serves all tools (owner decision). Each object keeps its own style. With a selection, a change restyles only the selection and leaves the chosen style. This is the Size pattern, with one store in place of one per tool.
* A selection of one line style shows it in the control. A mixed selection leaves the control. `selection:cleared` puts the chosen style back.
* `change` commits, so one line style change is one undo step.
* Limit: a dashed outline hits only on its dashes ([decision](/decisions/outline-hit.md)). A press in a gap misses the object. The code marks this with a `shortcut:` comment.

# Wheel

A `wheel` listener on `#stage` steps the slider and dispatches `input`, the same path as a drag.[^src]

* Target: the selection wins, else the active tool, else nothing (no `preventDefault`). `ctrlKey` (trackpad pinch) is ignored, so browser zoom works.
* A mouse notch (`wheelDeltaY` a non-zero multiple of 120) is one step. Other events add `deltaY` up, one step per 100 px. `deltaY < 0` is up. The native range clamps to 1..10.
* One spin is one undo step: `change` fires 300 ms after the last event, or at once on `mouse:down:before` or an undo key (capture phase, before `undo.js`). So neither a press nor a fast undo loses the step.
* The owner confirmed one step per notch on a real mouse (2026-10-22). The trackpad path is not checked on hardware yet.

