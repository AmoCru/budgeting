import { extractPdfTextLayer, extractReceiptText, pdfTextContentToText, recognizePages } from '../receiptOcr';

describe('receipt OCR orchestration', () => {
  let modes;
  let interwordSpaces;
  let recognized;
  let terminated;
  let failPageId;

  beforeEach(() => {
    if (typeof window === 'undefined') global.window = {};
    modes = [];
    interwordSpaces = [];
    recognized = [];
    terminated = 0;
    failPageId = '';
    window.Tesseract = {
      PSM: { SINGLE_BLOCK: 6, SPARSE_TEXT: 11 },
      createWorker: () =>
        Promise.resolve({
          setParameters: parameters => {
            modes.push(parameters.tessedit_pageseg_mode);
            interwordSpaces.push(parameters.preserve_interword_spaces);
            return Promise.resolve();
          },
          recognize: page => {
            recognized.push(page.id);
            if (page.id === failPageId) return Promise.reject(new Error('Synthetic OCR pass failure'));
            return Promise.resolve({ data: { text: page.text, confidence: page.confidence } });
          },
          terminate: () => {
            terminated += 1;
            return Promise.resolve();
          },
        }),
    };
  });

  afterEach(() => {
    delete window.Tesseract;
  });

  it('runs enhanced single-block and original sparse-text passes with progress', async () => {
    const progress = [];
    const result = await recognizePages(
      [{ id: 'enhanced', text: 'first pass', confidence: 60 }],
      [{ id: 'original', text: 'second pass', confidence: 80 }],
      event => progress.push(event)
    );

    expect(modes).toEqual([6, 11]);
    expect(interwordSpaces).toEqual(['1', '1']);
    expect(recognized).toEqual(['enhanced', 'original']);
    expect(result.candidates.map(candidate => candidate.text)).toEqual(['first pass', 'second pass']);
    expect(result.warnings).toEqual([]);
    expect(terminated).toBe(1);
    expect(progress.some(event => event.passNumber === 2 && event.passCount === 2)).toBe(true);
    expect(progress.every(event => event.progress >= 0 && event.progress <= 1)).toBe(true);
  });

  it('keeps the first result when the second pass fails', async () => {
    failPageId = 'original';
    const result = await recognizePages(
      [{ id: 'enhanced', text: 'surviving first pass', confidence: 60 }],
      [{ id: 'original', text: 'failed second pass', confidence: 80 }],
      () => {}
    );

    expect(result.candidates.length).toBe(1);
    expect(result.candidates[0].text).toBe('surviving first pass');
    expect(result.warnings).toEqual(['OCR_PASS_FAILED']);
    expect(terminated).toBe(1);
  });

  it('keeps the second result when the first pass fails', async () => {
    failPageId = 'enhanced';
    const result = await recognizePages(
      [{ id: 'enhanced', text: 'failed first pass', confidence: 60 }],
      [{ id: 'original', text: 'surviving second pass', confidence: 80 }],
      () => {}
    );

    expect(result.candidates.length).toBe(1);
    expect(result.candidates[0].text).toBe('surviving second pass');
    expect(result.warnings).toEqual(['OCR_PASS_FAILED']);
    expect(terminated).toBe(1);
  });
});

describe('PDF text extraction', () => {
  let destroyed;
  let workerCalls;
  let originalFileReader;
  let originalWindowFileReader;
  let originalPdfjsLib;
  let originalCreateElement;
  let hadDocument;

  const textPage = text => ({
    items: text.split('\n').map((line, index) => ({
      str: line,
      hasEOL: true,
      transform: [1, 0, 0, 1, 0, 100 - index * 10],
    })),
  });

  const makeFile = () => ({
    name: 'synthetic.pdf',
    type: 'application/pdf',
    size: 128,
    data: new ArrayBuffer(8),
  });

  const makePdf = (contents, onDestroy) => ({
    numPages: contents.length,
    getPage: pageNumber => {
      const content = contents[pageNumber - 1];
      return Promise.resolve({
        getTextContent: () => (content instanceof Error ? Promise.reject(content) : Promise.resolve(content)),
        getViewport: () => ({ width: 100, height: 100 }),
        render: () => ({ promise: Promise.resolve() }),
      });
    },
    destroy: () => {
      onDestroy();
      return Promise.resolve();
    },
  });

  const setupPdf = pdf => {
    window.pdfjsLib = {
      GlobalWorkerOptions: {},
      getDocument: () => ({ promise: Promise.resolve(pdf) }),
    };
  };

  beforeEach(() => {
    if (typeof window === 'undefined') global.window = {};
    hadDocument = typeof global.document !== 'undefined';
    if (!hadDocument) global.document = {};
    originalFileReader = global.FileReader;
    originalWindowFileReader = window.FileReader;
    originalPdfjsLib = window.pdfjsLib;
    originalCreateElement = global.document.createElement;
    destroyed = 0;
    workerCalls = 0;

    global.FileReader = class MockFileReader {
      readAsArrayBuffer(file) {
        this.result = file.data;
        this.onload();
      }
    };
    window.FileReader = global.FileReader;
    global.document.createElement = tag => {
      if (tag !== 'canvas') return {};
      return {
        id: 'synthetic-ocr-page',
        text: 'OCR synthetic text',
        confidence: 86,
        width: 0,
        height: 0,
        getContext: () => ({}),
      };
    };
    window.Tesseract = {
      PSM: { SINGLE_BLOCK: 6, SPARSE_TEXT: 11 },
      createWorker: () => {
        workerCalls += 1;
        return Promise.resolve({
          setParameters: () => Promise.resolve(),
          recognize: page => Promise.resolve({ data: { text: page.text || '', confidence: page.confidence || 0 } }),
          terminate: () => Promise.resolve(),
        });
      },
    };
  });

  afterEach(() => {
    if (originalFileReader) global.FileReader = originalFileReader;
    else delete global.FileReader;
    if (originalWindowFileReader) window.FileReader = originalWindowFileReader;
    else delete window.FileReader;
    if (originalPdfjsLib) window.pdfjsLib = originalPdfjsLib;
    else delete window.pdfjsLib;
    if (originalCreateElement) global.document.createElement = originalCreateElement;
    if (!hadDocument) delete global.document;
    delete window.Tesseract;
  });

  it('reconstructs PDF text lines and adjacent columns', () => {
    const text = pdfTextContentToText({
      items: [
        { str: 'SYNTHETIC', transform: [1, 0, 0, 1, 0, 100] },
        { str: 'MARKET', transform: [1, 0, 0, 1, 0, 100], hasEOL: true },
        { str: 'PRODUCT ALPHA', transform: [1, 0, 0, 1, 0, 80] },
        { str: '3,29', transform: [1, 0, 0, 1, 0, 80], hasEOL: true },
        { str: 'TOTAL 3,29', transform: [1, 0, 0, 1, 0, 60], hasEOL: true },
      ],
    });

    expect(text).toBe('SYNTHETIC MARKET\nPRODUCT ALPHA 3,29\nTOTAL 3,29');
  });

  it('reads only the first five pages and reports truncation', async () => {
    const requested = [];
    const pdf = {
      numPages: 7,
      getPage: pageNumber => {
        requested.push(pageNumber);
        return Promise.resolve({
          getTextContent: () => Promise.resolve(textPage(`PAGE ${pageNumber}`)),
        });
      },
    };

    const result = await extractPdfTextLayer(pdf);

    expect(requested).toEqual([1, 2, 3, 4, 5]);
    expect(result.pages.length).toBe(5);
    expect(result.truncated).toBe(true);
    expect(result.text.indexOf('PAGE 5') >= 0).toBe(true);
    expect(result.text.indexOf('PAGE 6')).toBe(-1);
  });

  it('uses embedded PDF text without starting OCR', async () => {
    const expected = 'SYNTHETIC MARKET\nPRODUCT ALPHA 3,29\nTOTAL 3,29';
    const pdf = makePdf([textPage(expected)], () => {
      destroyed += 1;
    });
    setupPdf(pdf);
    const progress = [];

    const result = await extractReceiptText(makeFile(), event => progress.push(event));

    expect(result.extractionSource).toBe('pdf-text');
    expect(result.text).toBe(expected);
    expect(result.candidates.length).toBe(1);
    expect(result.candidates[0].confidence).toBe(null);
    expect(workerCalls).toBe(0);
    expect(destroyed).toBe(1);
    expect(progress.some(event => event.status === 'pdf-text-page')).toBe(true);
    expect(progress.some(event => event.status === 'pdf-page')).toBe(false);
  });

  it('falls back to OCR when any processed page has no usable text', async () => {
    const pdf = makePdf([textPage('DIGITAL PAGE'), { items: [] }], () => {
      destroyed += 1;
    });
    setupPdf(pdf);

    const result = await extractReceiptText(makeFile());

    expect(result.extractionSource).toBe('ocr');
    expect(result.warnings).toContain('PDF_OCR_FALLBACK');
    expect(result.candidates[0].text).toBe('OCR synthetic text\n\nOCR synthetic text');
    expect(workerCalls).toBe(1);
    expect(destroyed).toBe(1);
  });

  it('falls back to OCR when text-layer extraction fails', async () => {
    const pdf = makePdf([new Error('Synthetic text-layer failure')], () => {
      destroyed += 1;
    });
    setupPdf(pdf);

    const result = await extractReceiptText(makeFile());

    expect(result.extractionSource).toBe('ocr');
    expect(result.warnings).toContain('PDF_OCR_FALLBACK');
    expect(workerCalls).toBe(1);
    expect(destroyed).toBe(1);
  });
});
