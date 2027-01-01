// @flow
import { loadJSON } from 'utils/storage';

const SET_ENVELOPE = 'budget/envelope/SET';

export type Envelopes = { +[key: string]: number };

type Action = {
  type: string,
  categoryId: string,
  limit: number,
};

export const actions = {
  setEnvelope: (categoryId: string, limit: number) => ({
    type: SET_ENVELOPE,
    categoryId,
    limit,
  }),
};

export default function envelopesReducer(
  state: Envelopes = loadJSON('budgetapp-envelopes', {}),
  action: Action
): Envelopes {
  switch (action.type) {
    case SET_ENVELOPE:
      return { ...state, [action.categoryId]: action.limit };

    default:
      return state;
  }
}
