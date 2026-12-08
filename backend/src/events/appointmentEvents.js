import { EventEmitter } from 'node:events';

/**
 * Custom EventEmitter class for MediSlot appointment lifecycle events.
 */
class AppointmentEventEmitter extends EventEmitter {}

const appointmentEvents = new AppointmentEventEmitter();

appointmentEvents.on('error', (err) => {
  console.error('[EventEmitter] Appointment event error:', err.message);
});

export { AppointmentEventEmitter };
export default appointmentEvents;
