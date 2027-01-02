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
const LOW_RESOLUTION_WIDTH = 600;
const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp'];
const IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const scriptPromises = {};

function unique(values) {
  return values.filter((value, index) => values.indexOf(value) === index);
}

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

function enhanceCanvas(source) {
  try {
    const { width, height } = source;
    const context = source.getContext('2d');
    if (!context || !width || !height) return source;
    const imageData = context.getImageData(0, 0, width, height);
    const pixels = imageData.data;
    const count = width * height;
    const gray = new Uint8ClampedArray(count);
    const histogram = new Array(256).fill(0);

    for (let index = 0; index < count; index += 1) {
      const offset = index * 4;
      const value = Math.round(pixels[offset] * 0.299 + pixels[offset + 1] * 0.587 + pixels[offset + 2] * 0.114);
      gray[index] = value;
      histogram[value] += 1;
    }

    let low = 0;
    let high = 255;
    let accumulated = 0;
    for (let value = 0; value < 256; value += 1) {
      accumulated += histogram[value];
      if (accumulated >= count * 0.01) {
        low = value;
        break;
      }
    }
    accumulated = 0;
    for (let value = 255; value >= 0; value -= 1) {
      accumulated += histogram[value];
      if (accumulated >= count * 0.01) {
        high = value;
        break;
      }
    }

    const range = Math.max(1, high - low);
    const contrasted = new Uint8ClampedArray(count);
    for (let index = 0; index < count; index += 1) {
      contrasted[index] = Math.round(((gray[index] - low) * 255) / range);
    }

    const output = context.createImageData(width, height);
    const outputPixels = output.data;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const index = y * width + x;
        let value = contrasted[index];
        if (x > 0 && x < width - 1 && y > 0 && y < height - 1) {
          value = Math.round(
            contrasted[index] * 1.35 -
              (contrasted[index - 1] + contrasted[index + 1] + contrasted[index - width] + contrasted[index + width]) *
                0.0875
          );
        }
        const offset = index * 4;
        outputPixels[offset] = value;
        outputPixels[offset + 1] = value;
        outputPixels[offset + 2] = value;
        outputPixels[offset + 3] = 255;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const outputContext = canvas.getContext('2d');
    if (!outputContext) return source;
    outputContext.putImageData(output, 0, 0);
    return canvas;
  } catch (error) {
    // The unenhanced canvas remains usable when pixel processing is unavailable.
    return source;
  }
}

function upscaleImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      try {
        const sourceWidth = image.naturalWidth || 1;
        const sourceHeight = image.naturalHeight || 1;
        let scale = Math.min(6, Math.max(1, 1000 / sourceWidth));
        if (sourceHeight * scale > 12000) scale = 12000 / sourceHeight;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(sourceWidth * scale));
        canvas.height = Math.max(1, Math.round(sourceHeight * scale));
        const context = canvas.getContext('2d');
        if (!context) throw new Error('IMAGE_PREPROCESSING_FAILED');
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = 'high';
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve({
          page: canvas,
          enhancedPage: enhanceCanvas(canvas),
          sourceWidth: image.naturalWidth,
          sourceHeight: image.naturalHeight,
        });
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

export function pdfTextContentToText(content) {
  const items = content && Array.isArray(content.items) ? content.items : [];
  let text = '';
  let previousY = null;
  let previousHasEOL = false;

  items.forEach(item => {
    if (!item || typeof item.str !== 'string' || !item.str) return;
    const value = item.str.replace(/[\r\n]+/g, ' ');
    const y = item.transform && typeof item.transform[5] === 'number' ? item.transform[5] : null;
    const startsNewLine =
      text.length > 0 && (previousHasEOL || (previousY !== null && y !== null && Math.abs(y - previousY) > 1));

    if (startsNewLine) {
      if (text.charAt(text.length - 1) !== '\n') text += '\n';
    } else if (text && text.charAt(text.length - 1) !== '\n' && !/\s$/.test(text) && !/^\s/.test(value)) {
      text += ' ';
    }
    text += value;
    previousHasEOL = item.hasEOL === true;
    if (previousHasEOL && text.charAt(text.length - 1) !== '\n') text += '\n';
    if (y !== null) previousY = y;
  });

  return text
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function hasUsablePdfText(text) {
  return /[A-Za-z0-9\u00c0-\u024f]/.test(String(text || ''));
}

export async function extractPdfTextLayer(pdf, onProgress = () => {}) {
  const pageCount = Math.min(pdf.numPages, MAX_PDF_PAGES);
  const pages = [];

  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
    onProgress({
      status: 'pdf-text-page',
      progress: pageCount ? (pageNumber - 1) / pageCount : 0,
      pageNumber,
      pageCount,
    });
    // Read sequentially to limit browser memory usage and preserve page order.
    // eslint-disable-next-line no-await-in-loop
    const page = await pdf.getPage(pageNumber);
    // eslint-disable-next-line no-await-in-loop
    const content = await page.getTextContent();
    pages.push(pdfTextContentToText(content));
  }

  if (pageCount) {
    onProgress({ status: 'pdf-text-page', progress: 1, pageNumber: pageCount, pageCount });
  }
  return { pages, text: pages.join('\n\n').trim(), truncated: pdf.numPages > MAX_PDF_PAGES };
}

async function renderPdfPages(pdf, pageCount, onProgress) {
  const pages = [];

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

  return pages;
}

async function processPdf(file, onProgress) {
  const pdfjsLib = await loadScript(OCR_ASSETS.pdfScript, 'pdfjsLib');
  pdfjsLib.GlobalWorkerOptions.workerSrc = OCR_ASSETS.pdfWorker;
  const data = await readAsArrayBuffer(file);
  const pdf = await pdfjsLib.getDocument({ data }).promise;
  const pageCount = Math.min(pdf.numPages, MAX_PDF_PAGES);
  const truncated = pdf.numPages > MAX_PDF_PAGES;

  try {
    let textResult = null;
    try {
      textResult = await extractPdfTextLayer(pdf, event => {
        onProgress({ ...event, progress: event.progress * 0.25 });
      });
    } catch (error) {
      // A missing or broken text layer must not prevent the OCR fallback.
      textResult = null;
    }

    const hasCompleteTextLayer = Boolean(
      textResult && textResult.pages.length > 0 && textResult.pages.every(page => hasUsablePdfText(page))
    );
    if (hasCompleteTextLayer) {
      return { text: textResult.text, truncated, extractionSource: 'pdf-text' };
    }

    const pages = await renderPdfPages(pdf, pageCount, event => {
      onProgress({ ...event, progress: 0.25 + event.progress * 0.25 });
    });
    return { pages, truncated, extractionSource: 'ocr' };
  } finally {
    if (typeof pdf.destroy === 'function') await pdf.destroy();
  }
}

export async function recognizePages(primaryPages, secondaryPages, onProgress) {
  const Tesseract = await loadScript(OCR_ASSETS.tesseractScript, 'Tesseract');
  const psm = Tesseract.PSM || {};
  const passes = [
    {
      pages: primaryPages,
      pageSegMode: typeof psm.SINGLE_BLOCK === 'undefined' ? 6 : psm.SINGLE_BLOCK,
    },
    {
      pages: secondaryPages,
      pageSegMode: typeof psm.SPARSE_TEXT === 'undefined' ? 11 : psm.SPARSE_TEXT,
    },
  ];
  const candidates = [];
  const warnings = [];
  let worker;
  let firstError = null;
  let activePassIndex = 0;
  let activePageIndex = 0;

  worker = await Tesseract.createWorker('fra', 1, {
    workerPath: OCR_ASSETS.workerPath,
    corePath: OCR_ASSETS.corePath,
    langPath: OCR_ASSETS.langPath,
    logger: message => {
      if (!message) return;
      const pageCount = Math.max(1, passes[activePassIndex].pages.length);
      const pageProgress = typeof message.progress === 'number' ? message.progress : 0;
      const progress = (activePassIndex + (activePageIndex + pageProgress) / pageCount) / passes.length;
      onProgress({
        status: message.status || 'ocr',
        progress: Math.max(0, Math.min(1, progress)),
        pageNumber: activePageIndex + 1,
        pageCount,
        passNumber: activePassIndex + 1,
        passCount: passes.length,
      });
    },
  });

  for (let passIndex = 0; passIndex < passes.length; passIndex += 1) {
    activePassIndex = passIndex;
    const pass = passes[passIndex];
    const texts = [];
    const confidences = [];
    try {
      // A single worker is reused, while layout and image preprocessing vary by pass.
      // eslint-disable-next-line no-await-in-loop
      await worker.setParameters({
        tessedit_pageseg_mode: pass.pageSegMode,
        preserve_interword_spaces: '1',
      });
      for (let index = 0; index < pass.pages.length; index += 1) {
        activePageIndex = index;
        const pageCount = Math.max(1, pass.pages.length);
        onProgress({
          status: 'ocr-page',
          progress: (passIndex + index / pageCount) / passes.length,
          pageNumber: index + 1,
          pageCount,
          passNumber: passIndex + 1,
          passCount: passes.length,
        });
        // A Tesseract worker processes one recognition job at a time.
        // eslint-disable-next-line no-await-in-loop
        const result = await worker.recognize(pass.pages[index]);
        texts.push(result.data.text || '');
        if (typeof result.data.confidence === 'number') confidences.push(result.data.confidence);
      }
      candidates.push({
        text: texts.join('\n\n').trim(),
        confidence: confidences.length ? confidences.reduce((sum, value) => sum + value, 0) / confidences.length : null,
        pageSegMode: pass.pageSegMode,
      });
    } catch (error) {
      warnings.push('OCR_PASS_FAILED');
      if (!firstError) firstError = error;
    }
  }

  try {
    if (worker) await worker.terminate();
  } catch (error) {
    if (!firstError) firstError = error;
  }
  if (!candidates.length) throw firstError || new Error('OCR_LIBRARY_UNAVAILABLE');
  return { candidates, warnings: unique(warnings) };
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

  let primaryPages;
  let secondaryPages;
  let wasTruncated = false;
  let imageWidth = null;
  let imageHeight = null;
  let extractionSource = 'ocr';
  const warnings = [];
  if (isPdf) {
    const processed = await processPdf(file, progressCallback);
    wasTruncated = processed.truncated;
    extractionSource = processed.extractionSource;
    if (extractionSource === 'pdf-text') {
      const candidate = { text: processed.text, confidence: null, source: 'pdf-text' };
      return {
        ...candidate,
        candidates: [candidate],
        truncated: wasTruncated,
        sourceWidth: null,
        sourceHeight: null,
        extractionSource,
        warnings: unique(warnings),
      };
    }
    primaryPages = processed.pages;
    secondaryPages = processed.pages;
    warnings.push('PDF_OCR_FALLBACK');
  } else {
    progressCallback({ status: 'image-preprocessing', progress: 0 });
    const prepared = await upscaleImage(file);
    primaryPages = [prepared.enhancedPage];
    secondaryPages = [prepared.page];
    imageWidth = prepared.sourceWidth;
    imageHeight = prepared.sourceHeight;
    if (imageWidth && imageWidth < LOW_RESOLUTION_WIDTH) warnings.push('LOW_RESOLUTION_IMAGE');
  }

  if (!primaryPages.length) throw new Error('IMAGE_READ_FAILED');
  const result = await recognizePages(primaryPages, secondaryPages, event => {
    if (!isPdf) {
      progressCallback(event);
      return;
    }
    const pageProgress = typeof event.progress === 'number' ? event.progress : 0;
    progressCallback({ ...event, progress: 0.5 + pageProgress * 0.5 });
  });
  warnings.push(...result.warnings);
  return {
    ...result.candidates[0],
    candidates: result.candidates,
    truncated: wasTruncated,
    sourceWidth: imageWidth,
    sourceHeight: imageHeight,
    extractionSource,
    warnings: unique(warnings),
  };
}
