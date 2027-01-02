// @flow
import * as React from 'react';
import { connect } from 'react-redux';
import { Switch, Route, Redirect } from 'react-router-dom';

import ErrorBoundary from 'components/ErrorBoundary';
import AppError from 'components/AppError';
import Header from 'components/Header';
import Budget from 'routes/Budget';
import Reports from 'routes/Reports';
import Receipts from 'routes/Receipts';
import Settings from 'containers/Settings';
import './style.scss';

const AppContent = () => (
  <ErrorBoundary fallbackComponent={AppError}>
    <main>
      <Header />

      <Switch>
        <Route path="/budget" component={Budget} />
        <Route path="/reports" component={Reports} />
        <Route path="/receipts" component={Receipts} />
        <Route path="/settings" component={Settings} />
        <Redirect to="/budget" />
      </Switch>
    </main>
  </ErrorBoundary>
);

const AppWithSettings = ({ settings }) => <AppContent key={JSON.stringify(settings)} />;

export default connect(state => ({ settings: state.settings }))(AppWithSettings);
