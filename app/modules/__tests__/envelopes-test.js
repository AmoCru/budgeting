import envelopesReducer, { actions } from '../envelopes';

describe('envelopes module', () => {
  it('sets a monthly limit for a category', () => {
    const state = { 1: 100 };

    expect(envelopesReducer(state, actions.setEnvelope('2', 200))).toEqual({ 1: 100, 2: 200 });
  });
});
