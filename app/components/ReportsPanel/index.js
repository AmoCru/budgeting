// @flow
import * as React from 'react';
import { Switch, Route, Redirect } from 'react-router-dom';
import transactionReducer from 'modules/transactions';
import categoryReducer from 'modules/categories';
import { injectAsyncReducers } from 'store';
import InflowOutflow from 'containers/InflowOutflow';
import Spending from 'containers/Spending';
import type { Transaction } from 'modules/transactions';
import { t } from 'utils/i18n';
import ReportsTabbar from './ReportsTabbar';
import styles from './style.scss';

// inject reducers that might not have been originally there
injectAsyncReducers({
  transactions: transactionReducer,
  categories: categoryReducer,
});

type ReportsPanelProps = {
  transactions?: Transaction[],
  year?: number,
  onYearChange?: ?Function,
};

const ReportsPanel = ({ transactions, year, onYearChange }: ReportsPanelProps) => (
  <section>
    <div className={styles.heading}>
      <h2 className={styles.title}>{t('Insights')}</h2>
      <p className={styles.subtitle}>{t('See where your money comes from and goes.')}</p>
    </div>
    {onYearChange ? (
      <div className={styles.yearBar}>
        <button type="button" onClick={() => onYearChange(-1)} aria-label={t('Previous year')}>
          ‹
        </button>
        <span>{year}</span>
        <button type="button" onClick={() => onYearChange(1)} aria-label={t('Next year')}>
          ›
        </button>
      </div>
    ) : null}
    <ReportsTabbar />
    <div className={styles.chartCard}>
      <Switch>
        <Route path="/reports/inflow-outflow" render={() => <InflowOutflow transactions={transactions} />} />
        <Route path="/reports/spending" render={() => <Spending transactions={transactions} />} />
        <Redirect to="/reports/inflow-outflow" />
      </Switch>
    </div>
  </section>
);

ReportsPanel.defaultProps = {
  transactions: [],
  year: new Date().getFullYear(),
  onYearChange: null,
};

export default ReportsPanel;
