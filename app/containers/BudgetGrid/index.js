// @flow
import * as React from 'react';
import { connect } from 'react-redux';
import { getTransactions } from 'selectors/transactions';
import { getCategories } from 'selectors/categories';
import EntryFormRow from 'containers/EntryFormRow';
import type { Transaction } from 'modules/transactions';
import BudgetGridRow from 'components/BudgetGridRow';
import { t } from 'utils/i18n';
import styles from './style.scss';

type BudgetGridProps = {
  transactions: Transaction[],
  categories: Object,
  title?: string,
  subtitle?: string,
  frequency?: string,
  defaultDate?: string,
  showForm?: boolean,
};

export class BudgetGrid extends React.Component<BudgetGridProps> {
  state = {
    editTransactionId: '',
  };

  editTransaction = (id: String) => {
    this.setState({ editTransactionId: id });
  };

  getRowContent = (transaction, categories) =>
    transaction.id === this.state.editTransactionId ? (
      <EntryFormRow
        key={transaction.id}
        transaction={transaction}
        categories={categories}
        setEditTransaction={this.editTransaction}
        frequency={this.props.frequency}
        defaultDate={this.props.defaultDate}
      />
    ) : (
      <BudgetGridRow
        key={transaction.id}
        transaction={transaction}
        categories={categories}
        setEditTransaction={this.editTransaction}
      />
    );

  render() {
    const { transactions, categories, title, subtitle, showForm } = this.props;

    return (
      <div className={styles.container}>
        <div className={styles.heading}>
          <div>
            <h2 className={styles.title}>{t(title)}</h2>
            <p className={styles.subtitle}>{t(subtitle)}</p>
          </div>
          <span className={styles.count}>
            {`${transactions.length} ${t(transactions.length === 1 ? 'entry' : 'entries')}`}
          </span>
        </div>
        <table className={styles.budgetGrid}>
          <thead>
            <tr>
              <th>{t('Category')}</th>
              <th>{t('Description')}</th>
              <th>{t('Amount')}</th>
            </tr>
          </thead>
          <tbody>
            {transactions.length === 0 ? (
              <tr className={styles.emptyRow}>
                <td colSpan={3}>
                  <div className={styles.emptyState}>
                    <strong>{t('No transactions yet')}</strong>
                    <span>{t('Add your first income or expense below.')}</span>
                  </div>
                </td>
              </tr>
            ) : (
              transactions.map(
                (transaction: Transaction): React.Element<any> => this.getRowContent(transaction, categories)
              )
            )}
          </tbody>
          {showForm ? (
            <tfoot>
              <EntryFormRow frequency={this.props.frequency} defaultDate={this.props.defaultDate} />
            </tfoot>
          ) : null}
        </table>
      </div>
    );
  }
}

BudgetGrid.defaultProps = {
  title: 'Transactions',
  subtitle: 'Select a row to edit it.',
  showForm: true,
  frequency: undefined,
  defaultDate: undefined,
};

const mapStateToProps = (state, ownProps: Object) => ({
  transactions: typeof ownProps.transactions !== 'undefined' ? ownProps.transactions : getTransactions(state),
  categories: getCategories(state),
});

export default connect(mapStateToProps)(BudgetGrid);
