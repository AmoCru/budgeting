// @flow
import * as React from 'react';
import { Switch, Route, Redirect } from 'react-router-dom';
import transactionReducer from 'modules/transactions';
import categoryReducer from 'modules/categories';
import { injectAsyncReducers } from 'store';
import InflowOutflow from 'containers/InflowOutflow';
import Spending from 'containers/Spending';
import ReportsTabbar from './ReportsTabbar';
import styles from './style.scss';

// inject reducers that might not have been originally there
injectAsyncReducers({
  transactions: transactionReducer,
  categories: categoryReducer,
});

const ReportsPanel = () => (
  <section>
    <div className={styles.heading}>
      <h2 className={styles.title}>Insights</h2>
      <p className={styles.subtitle}>See where your money comes from and goes.</p>
    </div>
    <ReportsTabbar />
    <div className={styles.chartCard}>
      <Switch>
        <Route path="/reports/inflow-outflow" component={InflowOutflow} />
        <Route path="/reports/spending" component={Spending} />
        <Redirect to="/reports/inflow-outflow" />
      </Switch>
    </div>
  </section>
);

export default ReportsPanel;
