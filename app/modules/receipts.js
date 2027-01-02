// @flow
import { loadJSON } from 'utils/storage';
import { normalizeTransaction } from 'modules/transactions';
import { sanitizeReceiptDraft, validateReceiptDraft } from 'utils/receiptUtils';
import { IMPORT_RECEIPT, DELETE_RECEIPT } from './receiptActionTypes';

export { IMPORT_RECEIPT, DELETE_RECEIPT };

export type ReceiptItem = {
  +id: string,
  +description: string,
  +quantity: number,
  +unit: string,
  +unitPrice: number,
  +priceUnit: string,
  +total: number,
  +taxCode: string,
  +salePrice: ?number,
  +warnings: string[],
};

export type Receipt = {
  +id: string,
  +transactionId: number,
  +merchant: string,
  +date: string,
  +time: string,
  +total: number,
  +currency: string,
  +categoryId: string,
  +ocrConfidence: ?number,
  +warnings: string[],
  +items: ReceiptItem[],
  +createdAt: string,
};

type Action = {
  type: string,
  receipt?: Receipt,
  id?: string,
  transactionId?: number,
};

export function createReceiptId(transactionId: number): string {
  return `receipt-${Date.now()}-${transactionId}`;
}

export const actions = {
  importReceipt: (draft: Object) => (dispatch: Function, getState: Function) => {
    const errors = validateReceiptDraft(draft);
    if (errors.length) throw new Error(`INVALID_RECEIPT:${errors.join(',')}`);

    const state = getState();
    const transactions = state.transactions || [];
    const sanitized = sanitizeReceiptDraft(draft);
    const normalized = normalizeTransaction(transactions, {
      categoryId: sanitized.categoryId,
      description: `Ticket ${sanitized.merchant}`,
      value: sanitized.total,
      date: sanitized.date,
      frequency: 'specific',
    });
    const id = createReceiptId(normalized.id);
    const receipt = {
      ...sanitized,
      id,
      transactionId: normalized.id,
      createdAt: new Date().toISOString(),
      items: sanitized.items.map((item, index) => ({ ...item, id: `${id}-item-${index}` })),
    };
    const transaction = { ...normalized, receiptId: id, source: 'receipt' };

    dispatch({ type: IMPORT_RECEIPT, receipt, transaction });
    return receipt;
  },

  deleteReceipt: (receipt: Receipt) => ({
    type: DELETE_RECEIPT,
    id: receipt.id,
    transactionId: receipt.transactionId,
  }),
};

export default function receiptsReducer(
  state: Receipt[] = loadJSON('budgetapp-receipts', []),
  action: Action
): Receipt[] {
  switch (action.type) {
    case IMPORT_RECEIPT:
      return action.receipt ? [...state, action.receipt] : state;

    case DELETE_RECEIPT:
      return state.filter(receipt => receipt.id !== action.id);

    default:
      return state;
  }
}
