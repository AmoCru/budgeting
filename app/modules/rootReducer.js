// @flow
import type { Categories } from 'modules/categories';
import type { Transaction } from 'modules/transactions';
import type { Appointment } from 'modules/appointments';
import type { Envelopes } from 'modules/envelopes';
import appointmentsReducer from 'modules/appointments';
import envelopesReducer from 'modules/envelopes';

// Empty placeholder to reserve reducer namespace.
// Otherwise redux may complain when we asyncrhonously
// inject reducers.

export type State = {
  +categories?: Categories,
  +transactions?: Transaction[],
  +appointments?: Appointment[],
  +envelopes?: Envelopes,
};

/**
 * Routing to be implemented
 */
export default {
  nothing: () => ({}),
  appointments: appointmentsReducer,
  envelopes: envelopesReducer,
};
