// @flow
import * as React from 'react';
import { connect } from 'react-redux';
import { getTransactions } from 'selectors/transactions';
import type { Transaction } from 'modules/transactions';
import ReportsPanel from 'components/ReportsPanel';
import { getCurrentMonth } from 'utils/agenda';

type ReportsProps = {
  transactions: Transaction[],
};

type ReportsState = {
  year: number,
};

class Reports extends React.Component<ReportsProps, ReportsState> {
  state = {
    year: Number(getCurrentMonth().slice(0, 4)),
  };

  changeYear = (offset: number) => {
    this.setState(state => ({ year: state.year + offset }));
  };

  render() {
    const { transactions } = this.props;
    const { year } = this.state;
    const currentYear = Number(getCurrentMonth().slice(0, 4));
    const yearTransactions = transactions.filter(transaction => {
      if (!transaction.date) return year === currentYear;
      return transaction.date.startsWith(String(year));
    });

    return <ReportsPanel transactions={yearTransactions} year={year} onYearChange={this.changeYear} />;
  }
}

const mapStateToProps = state => ({
  transactions: getTransactions(state),
});

export default connect(mapStateToProps)(Reports);
