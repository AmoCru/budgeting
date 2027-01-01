// @flow
import * as React from 'react';
import { connect } from 'react-redux';
import type { TransactionSummary } from 'selectors/transactions';

import {
  sortTransactions,
  getInflowByCategoryName,
  getOutflowByCategoryName,
  getInflowBalance,
  getOutflowBalance,
  getTransactions,
} from 'selectors/transactions';

import StackedChart from 'components/StackedChart';

type InflowOutflowProps = {
  data: {
    inflow: TransactionSummary[],
    outflow: TransactionSummary[],
  },
  totals: {
    inflow: number,
    outflow: number,
  },
};

class InflowOutflow extends React.Component<InflowOutflowProps> {
  render() {
    const { data, totals } = this.props;
    return <StackedChart data={data} totals={totals} dataLabel="category" dataKey="categoryId" />;
  }
}

const mapStateToProps = (state, ownProps: Object) => {
  const transactions = typeof ownProps.transactions !== 'undefined' ? ownProps.transactions : getTransactions(state);
  const transactionState = { ...state, transactions };

  return {
    data: {
      inflow: sortTransactions(getInflowByCategoryName(transactionState)),
      outflow: sortTransactions(getOutflowByCategoryName(transactionState)),
    },
    totals: {
      inflow: getInflowBalance(transactionState),
      outflow: Math.abs(getOutflowBalance(transactionState)),
    },
  };
};

export default connect(mapStateToProps)(InflowOutflow);
