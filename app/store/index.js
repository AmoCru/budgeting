import { createStore, applyMiddleware, compose, combineReducers } from 'redux';
import thunk from 'redux-thunk';

import rootReducer from 'modules/rootReducer';
import { saveJSON } from 'utils/storage';
import { setI18nSettings } from 'utils/i18n';

const composeEnhancers = window.__REDUX_DEVTOOLS_EXTENSION_COMPOSE__ || compose;
const store = createStore(combineReducers(rootReducer), composeEnhancers(applyMiddleware(thunk)));
export default store;

store.subscribe(() => {
  const state = store.getState();
  if (state.transactions) saveJSON('budgetapp-transactions', state.transactions);
  if (state.receipts) saveJSON('budgetapp-receipts', state.receipts);
  if (state.envelopes) saveJSON('budgetapp-envelopes', state.envelopes);
  if (state.appointments) saveJSON('budgetapp-appointments', state.appointments);
  if (state.settings) {
    saveJSON('budgetapp-settings', state.settings);
    setI18nSettings(state.settings);
  }
});

/**
 * Register async loaded reducers in store and replace
 * current state-reducer with the a new reducer
 *
 * @export
 * @param {Object} store - the store object
 * @param {Object} asyncReducer - async reducer modules
 */
store.asyncReducers = {};

function replaceReducers(defaultReducers) {
  const merged = Object.assign({}, defaultReducers, store.asyncReducers);
  const combined = combineReducers(merged);
  store.replaceReducer(combined);
}

export function injectAsyncReducers(asyncReducers) {
  const injectReducers = Object.keys(asyncReducers).reduce((all, item) => {
    if (store.asyncReducers[item]) {
      delete all[item];
    }

    return all;
  }, asyncReducers);

  store.asyncReducers = Object.assign({}, store.asyncReducers, injectReducers);
  replaceReducers(rootReducer);
}

// hot reloading for reducers
if (module.hot) {
  module.hot.accept('../modules/rootReducer', () => {
    const nextReducer = require('../modules/rootReducer').default; // eslint-disable-line

    replaceReducers(nextReducer);
  });
}
