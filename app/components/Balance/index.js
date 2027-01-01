// @flow

import * as React from 'react';
import type { FormattedAmount } from 'utils/formatAmount';

import styles from './style.scss';

type BalanceProps = {
  title: string,
  amount: FormattedAmount,
  colorize?: boolean,
  prefix?: ?string,
  negative?: boolean,
};

const Balance = ({ title, amount, colorize, prefix, negative }: BalanceProps) => {
  let amountCls = '';

  if (negative || (colorize && amount.isNegative)) {
    amountCls = styles.neg;
  } else if (colorize) {
    amountCls = styles.pos;
  }

  return (
    <div className={styles.balanceWrapper}>
      <div className={styles.balanceItem}>
        <div className={styles.balanceTitle}>{title}</div>
        <div className={amountCls ? `${styles.balanceAmount} ${amountCls}` : styles.balanceAmount}>
          {prefix ? <span className={styles.balanceSymbol}>{prefix}</span> : null}
          {amount.text}
        </div>
      </div>
    </div>
  );
};

Balance.defaultProps = {
  colorize: true,
  prefix: null,
  negative: false,
};

export default Balance;
