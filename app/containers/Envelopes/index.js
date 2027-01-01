// @flow
import * as React from 'react';
import { connect } from 'react-redux';
import { getCategories } from 'selectors/categories';
import { inflowCategories } from 'modules/defaults';
import { actions } from 'modules/envelopes';
import formatAmount from 'utils/formatAmount';
import { t } from 'utils/i18n';
import type { Transaction } from 'modules/transactions';
import styles from './style.scss';

type EnvelopesProps = {
  categories: Object,
  envelopes: Object,
  transactions: Transaction[],
  setEnvelope: Function,
};

export class Envelopes extends React.Component<EnvelopesProps> {
  getSpent = (categoryId: string): number =>
    this.props.transactions.reduce((total, transaction) => {
      if (transaction.categoryId === categoryId && transaction.value < 0) {
        return total + Math.abs(transaction.value);
      }
      return total;
    }, 0);

  render() {
    const { categories, envelopes } = this.props;

    return (
      <section className={styles.container}>
        <div className={styles.heading}>
          <h2 className={styles.title}>{t('Envelopes')}</h2>
          <p className={styles.subtitle}>{t('Set a monthly limit for each category.')}</p>
        </div>
        <div className={styles.grid}>
          {Object.keys(categories)
            .filter(categoryId => !inflowCategories.includes(categoryId))
            .map(categoryId => {
              const spent = this.getSpent(categoryId);
              const limit = envelopes[categoryId] || 0;
              const remaining = limit - spent;

              return (
                <div className={styles.envelope} key={categoryId}>
                  <div className={styles.envelopeHeader}>
                    <span className={styles.envelopeName}>{categories[categoryId]}</span>
                    <span className={remaining < 0 ? styles.negative : styles.positive}>
                      {limit > 0 ? `${formatAmount(remaining).text} ${t('left')}` : t('No limit set')}
                    </span>
                  </div>
                  <div className={styles.envelopeSpent}>
                    {t('Spent')} {formatAmount(spent, false).text}
                  </div>
                  <label className={styles.limitLabel} htmlFor={`envelope-${categoryId}`}>
                    {t('Monthly limit')}
                    <input
                      id={`envelope-${categoryId}`}
                      type="number"
                      min="0"
                      step="any"
                      value={limit}
                      onChange={event => this.props.setEnvelope(categoryId, Number(event.target.value))}
                      aria-label={`${categories[categoryId]} ${t('monthly limit')}`}
                    />
                  </label>
                </div>
              );
            })}
        </div>
      </section>
    );
  }
}

const mapStateToProps = state => ({
  categories: getCategories(state),
  envelopes: state.envelopes || {},
});

const mapDispatchToProps = {
  setEnvelope: actions.setEnvelope,
};

export default connect(
  mapStateToProps,
  mapDispatchToProps
)(Envelopes);
