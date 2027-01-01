// @flow

import React from 'react';
import { t } from 'utils/i18n';
import styles from './style.scss';

const AppError = () => (
  <div className={styles.errorScreen}>
    <div className={styles.errorContainer}>
      <h1 className={styles.errorTitle}>{t('Sorry, something went wrong.')}</h1>
      <p>{t('We are working on it and will fix it as soon as possible.')}</p>
    </div>
  </div>
);

export default AppError;
