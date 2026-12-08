import {
  STATUS_LABELS,
  STATUS_STYLES,
  formatDisplayDate,
  formatRupees,
} from '../utils/formatters';

export default function AppointmentCard({ appointment, onCancel, cancellingId }) {
  const isVideo = appointment.visitType === 'video';
  const isBooked = appointment.status === 'booked';
  const isCancelling = cancellingId === appointment._id;
  const badgeClass = STATUS_STYLES[appointment.status] || STATUS_STYLES.booked;
  const statusLabel = STATUS_LABELS[appointment.status] || appointment.status;
  const doctorName = appointment.doctorId?.name || 'Assigned Specialist';
  const specialization = appointment.doctorId?.specialization || 'Clinic';

  return (
    <article className="h-full bg-surface border border-outline-variant rounded-lg p-6 shadow-sm hover:shadow-md hover:border-primary transition-shadow duration-state-change flex flex-col justify-between gap-4">
      <div className="flex flex-col gap-4">
        <header className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-mono-md text-secondary">
                {appointment.appointmentNo}
              </span>
              {isVideo && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
                  <span className="material-symbols-outlined text-label-sm" aria-hidden="true">
                    videocam
                  </span>
                  <span>VIDEO</span>
                </span>
              )}
            </div>
            <h3 className="font-title text-title-lg text-on-surface">{doctorName}</h3>
            <span className="font-body text-body-md text-on-surface-variant">
              {specialization}
            </span>
          </div>
          <span className={`px-3 py-1 rounded-full font-label text-label-sm ${badgeClass}`}>
            {statusLabel}
          </span>
        </header>

        <div className="grid grid-cols-2 gap-3 p-3.5 rounded-md bg-surface-container-low border border-outline-variant">
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-on-surface-variant">
              Date &amp; Time
            </span>
            <span className="font-body text-body-md text-on-surface tabular-nums">
              {formatDisplayDate(appointment.date)} · {appointment.timeSlot}
            </span>
          </div>
          <div className="flex flex-col gap-0.5 text-right">
            <span className="font-label text-label-sm text-on-surface-variant">
              Consultation Fee
            </span>
            <span className="font-title text-title-md text-primary tabular-nums">
              {formatRupees(appointment.fee)}
            </span>
          </div>
        </div>
      </div>

      <footer className="pt-3 border-t border-outline-variant flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 text-on-surface-variant">
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            {isVideo ? 'videocam' : 'local_hospital'}
          </span>
          <span className="font-label text-label-sm">
            {isVideo ? 'Video Visit' : 'In-person Visit'}
          </span>
        </div>

        {isBooked && onCancel ? (
          <button
            type="button"
            disabled={isCancelling}
            onClick={() => onCancel(appointment._id)}
            className="px-3.5 py-1.5 rounded-md bg-error-container text-on-error-container font-label text-label-sm hover:bg-error hover:text-on-error transition-colors duration-state-change disabled:opacity-60"
          >
            {isCancelling ? 'Cancelling...' : 'Cancel'}
          </button>
        ) : (
          <span className="font-label text-label-sm text-outline">No actions</span>
        )}
      </footer>
    </article>
  );
}
