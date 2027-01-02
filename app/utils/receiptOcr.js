// @flow

export const OCR_ASSETS = {
  tesseractScript: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.0.0/dist/tesseract.min.js',
  workerPath: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.0.0/dist/worker.min.js',
  corePath: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.0.0',
  langPath: 'https://tessdata.projectnaptha.com/4.0.0',
  pdfScript: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.min.js',
  pdfWorker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js',
};

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_PDF_PAGES = 5;
const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp'];
const IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const scriptPromises = {};

function loadScript(src, globalName) {
  if (typeof window === 'undefined') return Promise.reject(new Error('BROWSER_REQUIRED'));
  if (window[globalName]) return Promise.resolve(window[globalName]);
  if (scriptPromises[src]) return scriptPromises[src];

  scriptPromises[src] = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onload = () => {
      if (window[globalName]) resolve(window[globalName]);
      else reject(new Error('OCR_LIBRARY_UNAVAILABLE'));
    };
    script.onerror = () => reject(new Error('OCR_LIBRARY_DOWNLOAD_FAILED'));
    document.head.appendChild(script);
  }).catch(error => {
    delete scriptPromises[src];
    throw error;
  });

  return scriptPromises[src];
}

function readAsArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('FILE_READ_FAILED'));
    reader.readAsArrayBuffer(file);
  });
}

function upscaleImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      try {
        let scale = Math.min(6, Math.max(1, 1000 / image.naturalWidth));
        if (image.naturalHeight * scale > 12000) scale = 12000 / image.naturalHeight;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext('2d');
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = 'high';
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas);
      } catch (error) {
        URL.revokeObjectURL(url);
        reject(new Error('IMAGE_PREPROCESSING_FAILED'));
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('IMAGE_READ_FAILED'));
    };
    image.src = url;
  });
}

async function renderPdfPages(file, onProgress) {
  const pdfjsLib = await loadScript(OCR_ASSETS.pdfScript, 'pdfjsLib');
  pdfjsLib.GlobalWorkerOptions.workerSrc = OCR_ASSETS.pdfWorker;
  const data = await readAsArrayBuffer(file);
  const pdf = await pdfjsLib.getDocument({ data }).promise;
  const pageCount = Math.min(pdf.numPages, MAX_PDF_PAGES);
  const truncated = pdf.numPages > MAX_PDF_PAGES;
  const pages = [];

  try {
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      onProgress({ status: 'pdf-page', progress: pageNumber / (pageCount + 1), pageNumber, pageCount });
      // Render sequentially to limit browser memory usage.
      // eslint-disable-next-line no-await-in-loop
      const page = await pdf.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 2.5 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const context = canvas.getContext('2d');
      // eslint-disable-next-line no-await-in-loop
      await page.render({ canvasContext: context, viewport }).promise;
      pages.push(canvas);
    }
  } finally {
    if (typeof pdf.destroy === 'function') await pdf.destroy();
  }

  return { pages, truncated };
}

async function recognizePages(pages, onProgress) {
  const Tesseract = await loadScript(OCR_ASSETS.tesseractScript, 'Tesseract');
  let worker;
  const texts = [];
  const confidences = [];

  try {
    worker = await Tesseract.createWorker('fra', 1, {
      workerPath: OCR_ASSETS.workerPath,
      corePath: OCR_ASSETS.corePath,
      langPath: OCR_ASSETS.langPath,
      logger: message => {
        if (!message) return;
        onProgress({
          status: message.status || 'ocr',
          progress: typeof message.progress === 'number' ? message.progress : 0,
        });
      },
    });

    for (let index = 0; index < pages.length; index += 1) {
      onProgress({
        status: 'ocr-page',
        progress: index / pages.length,
        pageNumber: index + 1,
        pageCount: pages.length,
      });
      // A Tesseract worker processes one recognition job at a time.
      // eslint-disable-next-line no-await-in-loop
      const result = await worker.recognize(pages[index]);
      texts.push(result.data.text || '');
      if (typeof result.data.confidence === 'number') confidences.push(result.data.confidence);
    }
  } finally {
    if (worker) await worker.terminate();
  }

  return {
    text: texts.join('\n\n').trim(),
    confidence: confidences.length ? confidences.reduce((sum, value) => sum + value, 0) / confidences.length : null,
  };
}

export async function extractReceiptText(file, progressCallback = () => {}) {
  if (!file) throw new Error('NO_FILE');
  if (file.size > MAX_FILE_SIZE) throw new Error('FILE_TOO_LARGE');

  const extension = String(file.name || '')
    .split('.')
    .pop()
    .toLowerCase();
  const isPdf = file.type === 'application/pdf' || extension === 'pdf';
  const isImage = IMAGE_MIME_TYPES.includes(file.type) || IMAGE_EXTENSIONS.includes(extension);

  if (!isPdf && !isImage) throw new Error('UNSUPPORTED_FILE');

  let pages;
  let truncated = false;
  if (isPdf) {
    const rendered = await renderPdfPages(file, progressCallback);
    ({ pages, truncated } = rendered);
  } else {
    progressCallback({ status: 'image-preprocessing', progress: 0 });
    pages = [await upscaleImage(file)];
  }

  const result = await recognizePages(pages, progressCallback);
  return { ...result, truncated };
}
