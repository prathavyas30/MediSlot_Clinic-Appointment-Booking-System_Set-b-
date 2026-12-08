import appointmentEvents from '../events/appointmentEvents.js';

let isRegistered = false;

/**
 * Registers the asynchronous reminder listener on the shared EventEmitter instance.
 * Guarded to ensure it attaches only once.
 */
export function registerReminderListener(delayMs = 2000) {
  if (isRegistered) {
    return;
  }
  isRegistered = true;

  appointmentEvents.on('appointment-booked', (payload) => {
    try {
      const startTime = new Date().toISOString();
      const { appointmentNo, doctorName, date, timeSlot } = payload || {};
      console.log(
        `[REMINDER] start ${startTime} | appointmentNo=${appointmentNo} doctor="${doctorName}" date=${date} timeSlot=${timeSlot}`
      );

      setTimeout(() => {
        Promise.resolve()
          .then(() => {
            if (!appointmentNo || !doctorName) {
              throw new Error('Incomplete reminder payload');
            }
            const doneTime = new Date().toISOString();
            console.log(
              `[REMINDER] done ${doneTime} | appointmentNo=${appointmentNo} doctor="${doctorName}" date=${date} timeSlot=${timeSlot}`
            );
          })
          .catch((err) => {
            console.error('[REMINDER] async error:', err.message);
          });
      }, delayMs);
    } catch (err) {
      console.error('[REMINDER] listener error:', err.message);
    }
  });
}
