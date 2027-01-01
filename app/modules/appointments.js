// @flow
import { loadJSON } from 'utils/storage';

const ADD_APPOINTMENT = 'budget/appointment/ADD';
const DELETE_APPOINTMENT = 'budget/appointment/DELETE';

export type Appointment = {
  +id: number,
  +title: string,
  +date: string,
  +time?: string,
};

type UnindexedAppointment = {
  title: string,
  date: string,
  time?: string,
};

type Action = {
  type: string,
  appointment: Appointment,
  id?: number,
};

export function getNextAppointmentID(state: Appointment[]): number {
  return state.reduce((maxId, appointment) => Math.max(appointment.id, maxId), -1) + 1;
}

export const actions = {
  addAppointment: (appointment: UnindexedAppointment) => (dispatch: Function, getState: Function) =>
    dispatch({
      type: ADD_APPOINTMENT,
      appointment: {
        ...appointment,
        id: getNextAppointmentID(getState().appointments),
      },
    }),

  deleteAppointment: (id: number) => ({
    type: DELETE_APPOINTMENT,
    id,
  }),
};

export default function appointmentsReducer(
  state: Appointment[] = loadJSON('budgetapp-appointments', []),
  action: Action
): Appointment[] {
  switch (action.type) {
    case ADD_APPOINTMENT:
      return [...state, action.appointment];

    case DELETE_APPOINTMENT:
      return state.filter(appointment => appointment.id !== action.id);

    default:
      return state;
  }
}
