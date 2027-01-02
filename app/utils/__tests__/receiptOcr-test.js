import { recognizePages } from '../receiptOcr';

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
