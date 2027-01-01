import { loadJSON, saveJSON } from '../storage';

describe('storage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('returns the fallback when nothing is stored', () => {
    expect(loadJSON('missing', { value: 1 })).toEqual({ value: 1 });
  });

  it('saves and loads JSON values', () => {
    expect(saveJSON('budget', { value: 1 })).toBe(true);
    expect(loadJSON('budget', {})).toEqual({ value: 1 });
  });
});
