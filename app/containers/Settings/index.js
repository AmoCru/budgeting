// @flow
import * as React from 'react';
import { connect } from 'react-redux';
import { actions } from 'modules/settings';
import { t } from 'utils/i18n';
import styles from './style.scss';

type SettingsProps = {
  settings: Object,
  updateSettings: Function,
};

const Settings = ({ settings, updateSettings }: SettingsProps) => (
  <section className={styles.container}>
    <div className={styles.heading}>
      <h2 className={styles.title}>{t('Settings')}</h2>
      <p className={styles.subtitle}>{t('Choose your default locale and currency.')}</p>
    </div>
    <div className={styles.card}>
      <div className={styles.field}>
        <label htmlFor="settings-language">
          {t('Language')}
          <select
            id="settings-language"
            value={settings.language}
            onChange={event => updateSettings({ language: event.target.value })}
          >
            <option value="fr">{t('French')}</option>
            <option value="en">{t('English')}</option>
          </select>
        </label>
      </div>
      <div className={styles.field}>
        <label htmlFor="settings-currency">
          {t('Currency')}
          <select
            id="settings-currency"
            value={settings.currency}
            onChange={event => updateSettings({ currency: event.target.value })}
          >
            <option value="EUR">{t('Euro')}</option>
            <option value="USD">{t('US dollar')}</option>
            <option value="GBP">{t('British pound')}</option>
          </select>
        </label>
      </div>
      <div className={styles.field}>
        <label htmlFor="settings-locale">
          {t('Locale')}
          <select
            id="settings-locale"
            value={settings.locale}
            onChange={event => updateSettings({ locale: event.target.value })}
          >
            <option value="fr-FR">{t('France (fr-FR)')}</option>
            <option value="en-US">{t('United States (en-US)')}</option>
            <option value="en-GB">{t('United Kingdom (en-GB)')}</option>
          </select>
        </label>
      </div>
      <div className={styles.field}>
        <label htmlFor="settings-timezone">
          {t('Timezone')}
          <select
            id="settings-timezone"
            value={settings.timezone}
            onChange={event => updateSettings({ timezone: event.target.value })}
          >
            <option value="Europe/Paris">Europe/Paris</option>
            <option value="Europe/Berlin">Europe/Berlin</option>
            <option value="Europe/London">Europe/London</option>
          </select>
        </label>
      </div>
    </div>
    <p className={styles.note}>{t('Changes are saved automatically in this browser.')}</p>
  </section>
);

const mapStateToProps = state => ({
  settings: state.settings,
});

const mapDispatchToProps = {
  updateSettings: actions.updateSettings,
};

export default connect(
  mapStateToProps,
  mapDispatchToProps
)(Settings);
