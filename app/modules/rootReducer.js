// @flow
import type { Categories } from 'modules/categories';
import type { Transaction } from 'modules/transactions';
import type { Appointment } from 'modules/appointments';
import type { Envelopes } from 'modules/envelopes';
import type { Settings } from 'modules/settings';
import type { Receipt } from 'modules/receipts';
import appointmentsReducer from 'modules/appointments';
import envelopesReducer from 'modules/envelopes';
import settingsReducer from 'modules/settings';

// Empty placeholder to reserve reducer namespace.
// Otherwise redux may complain when we asyncrhonously
// inject reducers.

export type State = {
  +categories?: Categories,
  +transactions?: Transaction[],
  +receipts?: Receipt[],
  +appointments?: Appointment[],
  +envelopes?: Envelopes,
  +settings?: Settings,
};

/**
 * Routing to be implemented
 */
export default {
  nothing: () => ({}),
  appointments: appointmentsReducer,
  envelopes: envelopesReducer,
  settings: settingsReducer,
};
