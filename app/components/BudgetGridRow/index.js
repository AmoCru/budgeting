// @flow
import * as React from 'react';
import formatAmount from 'utils/formatAmount';
import type { Transaction } from 'modules/transactions';
import type { Categories } from 'modules/categories';
import styles from './style.scss';

type BudgetGridRowProps = {
  transaction: Transaction,
  categories: Categories,
  setEditTransaction: Function,
};
const BudgetGridRow = ({ transaction, categories, setEditTransaction }: BudgetGridRowProps) => {
  const amount = formatAmount(transaction.value);
  const amountCls = amount.isNegative ? styles.neg : styles.pos;
  const { id, categoryId, description, date, frequency } = transaction;
  const category = categories[categoryId];

  return (
    <tr key={id} onClick={() => setEditTransaction(id)} title="Click to edit">
      <td>
        <div className={styles.cellLabel}>Category</div>
        <div className={styles.cellContent}>
          <span className={styles.categoryBadge}>{category}</span>
        </div>
      </td>
      <td>
        <div className={styles.cellLabel}>Description</div>
        <div className={styles.cellContent}>
          <div>{description}</div>
          <div className={styles.meta}>
            {`${date || 'No date'} · ${frequency === 'fixed' ? 'Fixed monthly' : 'Specific'}`}
          </div>
        </div>
      </td>
      <td className={amountCls}>
        <div className={styles.cellLabel}>Amount</div>
        <div className={`${styles.cellContent} ${styles.amountBadge}`}>{amount.text}</div>
      </td>
    </tr>
  );
};

export default BudgetGridRow;
