// @flow
import * as React from 'react';
import { connect } from 'react-redux';
import transactionReducer from 'modules/transactions';
import categoryReducer from 'modules/categories';
import { injectAsyncReducers } from 'store';
import { getTransactions } from 'selectors/transactions';
import type { Transaction } from 'modules/transactions';
import BudgetGrid from 'containers/BudgetGrid';
import BalanceItem from 'components/Balance';
import BalanceRow from 'components/Balance/BalanceRow';
import Envelopes from 'containers/Envelopes';
import Appointments from 'containers/Appointments';
import formatAmount from 'utils/formatAmount';
import { t } from 'utils/i18n';
import {
  getCurrentMonth,
  shiftMonth,
  getMonthLabel,
  getMonthTransactions,
  getWeekStart,
  getWeekLabel,
  getWeekTransactions,
  shiftWeek,
} from 'utils/agenda';
import styles from './style.scss';

// inject reducers that might not have been originally there
injectAsyncReducers({
  transactions: transactionReducer,
  categories: categoryReducer,
});

type BudgetProps = {
  transactions: Transaction[],
};

type BudgetState = {
  selectedMonth: string,
  selectedWeek: string,
};

class Budget extends React.Component<BudgetProps, BudgetState> {
  constructor(props: BudgetProps) {
    super(props);
    const selectedMonth = getCurrentMonth();
    this.state = {
      selectedMonth,
      selectedWeek: getWeekStart(`${selectedMonth}-01`),
    };
  }

  changeMonth = (offset: number) => {
    this.setState(state => {
      const selectedMonth = shiftMonth(state.selectedMonth, offset);
      return {
        selectedMonth,
        selectedWeek: getWeekStart(`${selectedMonth}-01`),
      };
    });
  };

  changeWeek = (offset: number) => {
    this.setState(state => ({ selectedWeek: shiftWeek(state.selectedWeek, offset) }));
  };

  render() {
    const { transactions } = this.props;
    const { selectedMonth, selectedWeek } = this.state;
    const monthTransactions = getMonthTransactions(transactions, selectedMonth);
    const fixedTransactions = monthTransactions.filter(transaction => transaction.frequency === 'fixed');
    const specificTransactions = monthTransactions.filter(transaction => transaction.frequency !== 'fixed');
    const weekTransactions = getWeekTransactions(monthTransactions, selectedWeek);
    const inflow = monthTransactions.reduce(
      (total, transaction) => total + (transaction.value > 0 ? transaction.value : 0),
      0
    );
    const outflow = monthTransactions.reduce(
      (total, transaction) => total + (transaction.value < 0 ? transaction.value : 0),
      0
    );
    const balance = inflow + outflow;

    return (
      <section>
        <div className={styles.monthBar}>
          <button type="button" onClick={() => this.changeMonth(-1)} aria-label={t('Previous month')}>
            ‹
          </button>
          <h2>{getMonthLabel(selectedMonth)}</h2>
          <button type="button" onClick={() => this.changeMonth(1)} aria-label={t('Next month')}>
            ›
          </button>
        </div>
        <BalanceRow>
          <BalanceItem amount={formatAmount(inflow, false)} title={t('Money in')} prefix="+" />
          <BalanceItem amount={formatAmount(outflow, false)} title={t('Money out')} prefix="-" negative />
          <BalanceItem
            amount={formatAmount(balance, false)}
            title={t('Remaining balance')}
            colorize={false}
            prefix="="
          />
        </BalanceRow>
        <Envelopes transactions={monthTransactions} />
        <BudgetGrid
          transactions={fixedTransactions}
          title="Fixed monthly items"
          subtitle="Recurring income and expenses"
          frequency="fixed"
          defaultDate={`${selectedMonth}-01`}
        />
        <BudgetGrid
          transactions={specificTransactions}
          title="Specific transactions"
          subtitle="One-off income and expenses"
          frequency="specific"
          defaultDate={`${selectedMonth}-01`}
        />
        <div className={styles.weekBar}>
          <button type="button" onClick={() => this.changeWeek(-1)} aria-label={t('Previous week')}>
            ‹
          </button>
          <h3>{getWeekLabel(selectedWeek)}</h3>
          <button type="button" onClick={() => this.changeWeek(1)} aria-label={t('Next week')}>
            ›
          </button>
        </div>
        <BudgetGrid
          transactions={weekTransactions}
          title="Weekly expenses"
          subtitle="Add or review this week's entries"
          frequency="specific"
          defaultDate={selectedWeek}
        />
        <Appointments key={selectedMonth} month={selectedMonth} />
      </section>
    );
  }
}

const mapStateToProps = state => ({
  transactions: getTransactions(state),
});

export default connect(mapStateToProps)(Budget);
