import configureStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import receiptsReducer, { actions, createReceiptId, IMPORT_RECEIPT } from '../receipts';
import { DELETE_RECEIPT } from '../receiptActionTypes';
import transactionsReducer from '../transactions';

jest.mock('utils/storage', () => ({
  loadJSON: jest.fn((key, fallback) => fallback),
}));

const middlewares = [thunk];
const mockStore = configureStore(middlewares);

const draft = {
  merchant: 'Intermarché',
  date: '2024-05-20',
  time: '10:15',
  total: 12.34,
  categoryId: '1',
  warnings: [],
  rawText: 'must not be persisted',
  items: [
    {
      description: 'PRODUCT ALPHA',
      quantity: 1,
      unit: 'unit',
      unitPrice: 12.34,
      priceUnit: 'unit',
      total: 12.34,
      taxCode: 'A',
      salePrice: null,
      warnings: [],
      reviewId: 'must not be persisted',
    },
  ],
};

describe('receipts module', () => {
  it('creates a receipt id tied to the transaction id', () => {
    expect(createReceiptId(7)).toMatch(/^receipt-\d+-7$/);
  });

  it('imports a sanitized receipt and its linked outflow atomically', async () => {
    const store = mockStore({ transactions: [], receipts: [] });
    const receipt = await store.dispatch(actions.importReceipt(draft));
    const exportedActions = store.getActions();

    expect(exportedActions).toHaveLength(1);
    expect(exportedActions[0].type).toBe(IMPORT_RECEIPT);
    expect(receipt.id).toMatch(/^receipt-\d+-0$/);
    expect(receipt.transactionId).toBe(0);
    expect(receipt.rawText).toBeUndefined();
    expect(receipt.items[0].reviewId).toBeUndefined();
    expect(exportedActions[0].transaction).toEqual({
      id: 0,
      categoryId: '1',
      description: 'Ticket Intermarché',
      value: -12.34,
      date: '2024-05-20',
      frequency: 'specific',
      receiptId: receipt.id,
      source: 'receipt',
    });
    expect(receiptsReducer([], exportedActions[0])).toEqual([receipt]);
    expect(transactionsReducer([], exportedActions[0])).toEqual([exportedActions[0].transaction]);
  });

  it('deletes the receipt and linked transaction together', async () => {
    const store = mockStore({ transactions: [], receipts: [] });
    const receipt = await store.dispatch(actions.importReceipt(draft));
    const importAction = store.getActions()[0];
    store.clearActions();

    store.dispatch(actions.deleteReceipt(receipt));
    const deleteAction = store.getActions()[0];

    expect(deleteAction.type).toBe(DELETE_RECEIPT);
    expect(receiptsReducer([receipt], deleteAction)).toEqual([]);
    expect(transactionsReducer([importAction.transaction], deleteAction)).toEqual([]);
  });

  it('rejects invalid drafts before dispatching', () => {
    const store = mockStore({ transactions: [], receipts: [] });
    const invalid = { ...draft, items: [{ ...draft.items[0], quantity: 0 }] };

    expect(() => store.dispatch(actions.importReceipt(invalid))).toThrow('INVALID_RECEIPT:ITEM_FIELDS_REQUIRED');
    expect(store.getActions()).toHaveLength(0);
  });
});
