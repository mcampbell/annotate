// OCR engine: Tesseract in a worker, from the data tags that build.js fills. It sends nothing over the network.
(function (Annot) {
  const asset = (id) => document.getElementById(id).textContent;
  let worker; // promise of the one worker, made on the first call

  const start = () =>
    new Promise((resolve, reject) => {
      // index.html has empty data tags: a browser does not load `src` for a data type.
      if (!asset('ocr-worker')) throw new Error('no OCR data in this page. Use the built file: npm run build');
      // One Blob for core and worker: importScripts of a second Blob URL fails on file://.
      // The core defines TesseractCore, so the worker script does not import it.
      const workerPath = URL.createObjectURL(new Blob([asset('ocr-core'), ';', asset('ocr-worker')], { type: 'text/javascript' }));
      // The worker fetches langPath + '/eng.traineddata.gz'. The '#' makes that suffix a fragment, which a data: URL fetch drops.
      const langPath = `data:application/gzip;base64,${asset('ocr-eng')}#`;
      // errorHandler: without it, a failed language load or init never settles the createWorker promise.
      const errorHandler = (err) => reject(new Error(err));
      Tesseract.createWorker('eng', 1, { workerPath, workerBlobURL: false, cacheMethod: 'none', langPath, errorHandler }).then(resolve, reject);
    });

  // Text of an image source (a canvas element). A failed start is not kept: the next call tries again.
  Annot.recognize = async (source) => {
    worker ??= start().catch((err) => {
      worker = undefined;
      throw err;
    });
    const { data } = await (await worker).recognize(source);
    return data.text;
  };
})(globalThis.Annot ??= {});
