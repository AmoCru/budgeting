// @flow
import * as React from 'react';

import NavLink from 'components/NavLink';
import { t } from 'utils/i18n';
import styles from './style.scss';

const ReportsTabbar = () => (
  <div className={styles.tabbar}>
    <NavLink to="/reports/inflow-outflow" label={t('Inflow vs Outflow')} styles={styles} />
    <NavLink to="/reports/spending" label={t('Spending by Category')} styles={styles} />
  </div>
);

export default ReportsTabbar;
