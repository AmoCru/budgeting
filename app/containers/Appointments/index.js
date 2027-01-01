// @flow
import * as React from 'react';
import { connect } from 'react-redux';
import { actions } from 'modules/appointments';
import type { Appointment } from 'modules/appointments';
import { t } from 'utils/i18n';
import styles from './style.scss';

type AppointmentsProps = {
  appointments: Appointment[],
  addAppointment: Function,
  deleteAppointment: Function,
  month: string,
};

type AppointmentsState = {
  title: string,
  date: string,
  time: string,
};

export class Appointments extends React.Component<AppointmentsProps, AppointmentsState> {
  constructor(props: AppointmentsProps) {
    super(props);
    this.state = {
      title: '',
      date: `${props.month}-01`,
      time: '',
    };
  }

  handleSubmit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { title, date, time } = this.state;
    if (!title || !date) return;

    this.props.addAppointment({ title, date, time });
    this.setState({ title: '', time: '' });
  };

  render() {
    const { appointments, month, deleteAppointment } = this.props;
    const monthAppointments = appointments
      .filter(appointment => appointment.date.startsWith(month))
      .sort((first, second) => `${first.date}${first.time || ''}`.localeCompare(`${second.date}${second.time || ''}`));

    return (
      <section className={styles.container}>
        <div className={styles.heading}>
          <h2 className={styles.title}>{t('Agenda')}</h2>
          <p className={styles.subtitle}>{t('Appointments and reminders for this month.')}</p>
        </div>
        <div className={styles.list}>
          {monthAppointments.length === 0 ? (
            <p className={styles.empty}>{t('No appointments this month.')}</p>
          ) : (
            monthAppointments.map(appointment => (
              <div className={styles.appointment} key={appointment.id}>
                <div>
                  <strong>{appointment.title}</strong>
                  <span>
                    {appointment.date}
                    {appointment.time ? ` ${t('at')} ${appointment.time}` : ''}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => deleteAppointment(appointment.id)}
                  aria-label={`${t('Delete')} ${appointment.title}`}
                >
                  {t('Delete')}
                </button>
              </div>
            ))
          )}
        </div>
        <form className={styles.form} onSubmit={this.handleSubmit}>
          <input
            type="text"
            placeholder={t('Appointment')}
            aria-label={t('Appointment title')}
            value={this.state.title}
            onChange={event => this.setState({ title: event.target.value })}
          />
          <input
            type="date"
            aria-label={t('Appointment date')}
            value={this.state.date}
            onChange={event => this.setState({ date: event.target.value })}
          />
          <input
            type="time"
            aria-label={t('Appointment time')}
            value={this.state.time}
            onChange={event => this.setState({ time: event.target.value })}
          />
          <button className={styles.addButton} type="submit">
            {t('Add')}
          </button>
        </form>
      </section>
    );
  }
}

const mapStateToProps = state => ({
  appointments: state.appointments || [],
});

const mapDispatchToProps = {
  addAppointment: actions.addAppointment,
  deleteAppointment: actions.deleteAppointment,
};

export default connect(
  mapStateToProps,
  mapDispatchToProps
)(Appointments);
