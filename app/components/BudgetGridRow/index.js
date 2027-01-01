// @flow
import * as React from 'react';
import formatAmount from 'utils/formatAmount';
import { t } from 'utils/i18n';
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
    <tr key={id} onClick={() => setEditTransaction(id)} title={t('Click to edit')}>
      <td>
        <div className={styles.cellLabel}>{t('Category')}</div>
        <div className={styles.cellContent}>
          <span className={styles.categoryBadge}>{category}</span>
        </div>
      </td>
      <td>
        <div className={styles.cellLabel}>{t('Description')}</div>
        <div className={styles.cellContent}>
          <div>{description}</div>
          <div className={styles.meta}>
            {`${date || t('No date')} · ${frequency === 'fixed' ? t('Fixed monthly') : t('Specific')}`}
          </div>
        </div>
      </td>
      <td className={amountCls}>
        <div className={styles.cellLabel}>{t('Amount')}</div>
        <div className={`${styles.cellContent} ${styles.amountBadge}`}>{amount.text}</div>
      </td>
    </tr>
  );
};

export default BudgetGridRow;
