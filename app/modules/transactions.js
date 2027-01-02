// @flow
import { loadJSON } from 'utils/storage';
import { defaultTransactions, inflowCategories } from './defaults';
import { IMPORT_RECEIPT, DELETE_RECEIPT } from './receiptActionTypes';

/**
 * Action Constants
 */
const ADD_TRANSACTION = 'budget/transaction/ADD';
const UPDATE_TRANSACTION = 'budget/transaction/UPDATE';
const DELETE_TRANSACTION = 'budget/transaction/DELETE';

export type Transaction = {
  +id: number,
  +categoryId: string,
  +description: string,
  +value: number,
  +date?: string,
  +frequency?: string,
  +receiptId?: string,
  +source?: string,
};

type UnindexedTransaction = {
  categoryId: string,
  description: string,
  value: number,
  date?: string,
  frequency?: string,
};

type Action = {
  type: string,
  transaction: Transaction,
  id?: number,
  transactionId?: number,
};

/**
 * Helpers
 */
export function getNextTransactionID(state: Transaction[]): number {
  return state.reduce((maxId, todo) => Math.max(todo.id, maxId), -1) + 1;
}

export function normalizeTransaction(
  state: Transaction[],
  { categoryId, description, value, date, frequency }: UnindexedTransaction
): Transaction {
  const realValue = inflowCategories.includes(categoryId) ? Math.abs(value) : Math.abs(value) * -1;

  return {
    id: getNextTransactionID(state),
    categoryId,
    description,
    value: realValue,
    ...(date ? { date } : {}),
    ...(frequency ? { frequency } : {}),
  };
}

/**
 * Actions
 */
export const actions = {
  addTransaction: (transaction: UnindexedTransaction) => (dispatch: Function, getState: Function) =>
    dispatch({
      type: ADD_TRANSACTION,
      transaction: normalizeTransaction(getState().transactions, transaction),
    }),

  updateTransaction: (transaction: Transaction) => (dispatch: Function) =>
    dispatch({
      type: UPDATE_TRANSACTION,
      transaction,
    }),

  deleteTransaction: (id: $PropertyType<Transaction, 'id'>) => ({
    type: DELETE_TRANSACTION,
    id,
  }),
};

/**
 * Reducer
 */
export default function transactionsReducer(
  state: Transaction[] = loadJSON('budgetapp-transactions', defaultTransactions),
  action: Action
): Transaction[] {
  let newState;

  switch (action.type) {
    case ADD_TRANSACTION:
    case IMPORT_RECEIPT:
      return [...state, action.transaction];

    case UPDATE_TRANSACTION:
      newState = state.map(
        transaction => (transaction.id === action.transaction.id ? action.transaction : transaction)
      );
      return newState;

    case DELETE_TRANSACTION:
      return state.filter(todo => todo.id !== action.id);

    case DELETE_RECEIPT:
      return state.filter(transaction => transaction.id !== action.transactionId);

    default:
      return state;
  }
}
