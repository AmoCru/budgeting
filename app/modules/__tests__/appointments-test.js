import appointmentsReducer, { getNextAppointmentID } from '../appointments';

describe('appointments module', () => {
  it('gets the next appointment id', () => {
    expect(getNextAppointmentID([{ id: 4 }, { id: 2 }])).toBe(5);
  });

  it('adds and deletes appointments', () => {
    const initialState = [{ id: 0, title: 'Dentist', date: '2026-01-10', time: '10:00' }];
    const appointment = { id: 1, title: 'School', date: '2026-01-11' };
    const addedState = appointmentsReducer(initialState, {
      type: 'budget/appointment/ADD',
      appointment,
    });

    expect(addedState).toEqual([initialState[0], appointment]);
    expect(
      appointmentsReducer(addedState, {
        type: 'budget/appointment/DELETE',
        id: 0,
      })
    ).toEqual([appointment]);
  });
});
