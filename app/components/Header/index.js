// @flow
import * as React from 'react';
import OnIdle from '@modus/react-idle';
import NavLink from 'components/NavLink';
import Logo from './Logo';
import styles from './style.scss';

const GitHubButton = React.lazy(() => import('components/GitHubButton' /* webpackChunkName: "gh-btn" */));

export default () => (
  <header className={styles.header}>
    <div className={styles.brand}>
      <span className={styles.brandMark} aria-hidden="true">
        B
      </span>
      <div>
        <h1 className={styles.title}>Budget Agenda</h1>
        <p className={styles.subtitle}>Your agenda and budget</p>
      </div>
    </div>
    <nav className={styles.nav} aria-label="Main navigation">
      <NavLink to="/budget" label="Agenda" styles={styles} />
      <NavLink to="/reports" label="Reports" styles={styles} />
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
