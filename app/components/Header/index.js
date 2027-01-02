// @flow
import * as React from 'react';
import OnIdle from '@modus/react-idle';
import NavLink from 'components/NavLink';
import GitHubButton from 'components/GitHubButton';
import { t } from 'utils/i18n';
import Logo from './Logo';
import styles from './style.scss';

export default () => (
  <header className={styles.header}>
    <div className={styles.brand}>
      <span className={styles.brandMark} aria-hidden="true">
        B
      </span>
      <div>
        <h1 className={styles.title}>{t('Budget Agenda')}</h1>
        <p className={styles.subtitle}>{t('Your agenda and budget')}</p>
      </div>
    </div>
    <nav className={styles.nav} aria-label={t('Main navigation')}>
      <NavLink to="/budget" label={t('Agenda')} styles={styles} />
      <NavLink to="/reports" label={t('Reports')} styles={styles} />
      <NavLink to="/receipts" label={t('Receipts')} styles={styles} />
      <NavLink to="/settings" label={t('Settings')} styles={styles} />
    </nav>
    <OnIdle>
      <div className={styles.actions}>
        <GitHubButton className={styles.gitHubButton} type="Star" />
        <GitHubButton className={styles.gitHubButton} type="Fork" />
        <Logo />
      </div>
    </OnIdle>
  </header>
);
