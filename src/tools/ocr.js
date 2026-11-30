// OCR: drag a region, and the text of the image inside it goes to the clipboard. It makes no object (see `done` in app.js).
(function (Annot) {
  const PREVIEW_CHARS = 60;

  // The part of the image under the preview rect, at natural size, with no annotations. null if the rect is off the image.
  // Scene coordinates equal image pixels, and the rect has a center origin.
  const region = ({ left, top, width, height }) => {
    const img = Annot.canvas.backgroundImage;
    const area = Annot.cropBounds({ left: left - width / 2, top: top - height / 2, width, height }, img.width, img.height);
    if (!area) return null;
    const out = Object.assign(document.createElement('canvas'), { width: area.width, height: area.height });
    out.getContext('2d').drawImage(img.getElement(), area.left, area.top, area.width, area.height, 0, 0, area.width, area.height);
    return out;
  };

  // Text of the image under the rect. '' when the rect has no area on the image.
  const read = async (rect) => {
    const source = region(rect);
    return source ? (await Annot.recognize(source)).trim() : '';
  };

  // Status text for a result: line breaks as spaces, and only the start of a long text.
  const preview = (text) => {
    const line = text.replace(/\s+/g, ' ');
    return line.length > PREVIEW_CHARS ? `${line.slice(0, PREVIEW_CHARS)}...` : line;
  };

  const done = async (obj) => {
    try {
      Annot.status('Reading text...');
      const text = await read(obj);
      if (!text) return Annot.status('No text found.');
      await navigator.clipboard.writeText(text);
      Annot.status(`Copied text: ${preview(text)}`);
    } catch (err) {
      Annot.status(`OCR failed: ${err.message ?? err}`, true);
    }
  };

  Annot.registerTool({
    id: 'ocr',
    label: 'OCR',
    key: 'o',
    create: () => new fabric.Rect({ fill: 'rgba(21, 101, 192, 0.25)', strokeWidth: 0 }),
    drag: (obj, start, end) => obj.set(Annot.rectBetween(start, end)),
    applyStyle: (obj) => obj, // color, size, and line style do not apply: the rect is only a preview
    done,
  });
})(globalThis.Annot ??= {});
