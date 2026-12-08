import { useEffect, useMemo, useState } from 'react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import DoctorNavbar from '../components/DoctorNavbar';
import Footer from '../components/Footer';
import {
  MORNING_SLOTS,
  NEXT_STATUS_ACTION,
  STATUS_LABELS,
  STATUS_STYLES,
  formatDisplayDate,
  formatRupees,
} from '../utils/formatters';

export default function DoctorPanelPage() {
  const { user } = useAuth();
  const [doctorProfile, setDoctorProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [toggling, setToggling] = useState(false);

  const [appointmentIdInput, setAppointmentIdInput] = useState('');
  const [selectedNextStatus, setSelectedNextStatus] = useState('checked-in');
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [trackedAppointments, setTrackedAppointments] = useState([]);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  useEffect(() => {
    let active = true;
    async function loadDoctor() {
      setLoadingProfile(true);
      try {
        const { data } = await axiosClient.get('/doctors');
        const list = data?.data || [];
        const matched =
          list.find((d) => user?.doctorId && d._id === user.doctorId) ||
          list.find((d) => d.name === user?.name) ||
          null;
        if (active) {
          setDoctorProfile(matched);
        }
      } catch (err) {
        if (active) {
          setFeedback({
            type: 'error',
            message: err?.response?.data?.message || 'Unable to load doctor profile.',
          });
        }
      } finally {
        if (active) setLoadingProfile(false);
      }
    }
    loadDoctor();
    return () => {
      active = false;
    };
  }, [user]);

  const handleToggleAvailability = async () => {
    if (!doctorProfile) return;
    setToggling(true);
    setFeedback({ type: '', message: '' });
    try {
      const nextAvailability = !doctorProfile.isAvailable;
      const { data } = await axiosClient.patch(`/doctors/${doctorProfile._id}`, {
        isAvailable: nextAvailability,
      });
      setDoctorProfile(data?.data || { ...doctorProfile, isAvailable: nextAvailability });
      setFeedback({
        type: 'success',
        message: `Availability updated to ${
          nextAvailability ? 'Available for Clinic' : 'On Break'
        }. Doctor directory cache invalidated.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.message || 'Unable to update availability.',
      });
    } finally {
      setToggling(false);
    }
  };

  const applyStatusUpdate = async (appointmentId, nextStatus) => {
    setUpdatingStatus(true);
    setFeedback({ type: '', message: '' });
    try {
      const { data } = await axiosClient.patch(
        `/appointments/${appointmentId.trim()}/status`,
        { status: nextStatus }
      );
      const updated = data?.data;
      if (updated) {
        setTrackedAppointments((prev) => {
          const exists = prev.some((item) => item._id === updated._id);
          return exists
            ? prev.map((item) => (item._id === updated._id ? updated : item))
            : [updated, ...prev];
        });
      }
      setFeedback({
        type: 'success',
        message: data?.message || `Appointment status updated to '${nextStatus}'.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err?.response?.data?.message || 'Unable to update appointment status.',
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleManualStatusSubmit = (e) => {
    e.preventDefault();
    if (!appointmentIdInput.trim()) return;
    applyStatusUpdate(appointmentIdInput, selectedNextStatus);
  };

  const stats = useMemo(() => {
    const total = trackedAppointments.length;
    const checkedIn = trackedAppointments.filter(
      (a) => a.status === 'checked-in'
    ).length;
    const inConsult = trackedAppointments.filter(
      (a) => a.status === 'in-consultation'
    ).length;
    const completed = trackedAppointments.filter(
      (a) => a.status === 'completed'
    ).length;
    return { total, checkedIn, inConsult, completed };
  }, [trackedAppointments]);

  const bookedSlotsSet = useMemo(
    () => new Set(trackedAppointments.map((a) => a.timeSlot)),
    [trackedAppointments]
  );

  return (
    <div className="min-h-screen flex flex-col justify-between bg-background text-on-background">
      <DoctorNavbar
        specialization={doctorProfile?.specialization || 'Clinic'}
        isAvailable={doctorProfile?.isAvailable ?? true}
        onToggleAvailability={doctorProfile ? handleToggleAvailability : null}
        toggling={toggling}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 flex flex-col gap-8">
        {/* Welcome Banner */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg text-secondary">
              Welcome back, {doctorProfile?.name || user?.name || 'Doctor'}
            </h1>
            <p className="font-body text-body-lg text-on-surface-variant tabular-nums">
              Morning Clinic Queue (09:00 – 12:30)
              {doctorProfile
                ? ` · Standard Fee ${formatRupees(doctorProfile.consultationFee)}`
                : ''}
            </p>
          </div>
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-md bg-surface border border-outline-variant">
            <span className="material-symbols-outlined text-primary text-title-md" aria-hidden="true">
              schedule
            </span>
            <span className="font-label text-label-lg text-on-surface tabular-nums">
              {loadingProfile
                ? 'Loading profile...'
                : `${stats.total} Updated · ${MORNING_SLOTS.length} Slots`}
            </span>
          </div>
        </div>

        {feedback.message && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`rounded-lg p-4 border font-body text-body-md flex items-center gap-2.5 ${
              feedback.type === 'error'
                ? 'bg-error-container border-error text-on-error-container'
                : 'bg-tertiary-container border-tertiary text-on-tertiary-container'
            }`}
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              {feedback.type === 'error' ? 'error' : 'check_circle'}
            </span>
            <span>{feedback.message}</span>
          </div>
        )}

        {/* KPI Statistics Row */}
        <section
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch"
          aria-label="Clinic statistics"
        >
          <article className="bg-surface border border-outline-variant rounded-lg p-5 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-lg text-on-surface-variant">
                Tracked Appointments
              </span>
              <span className="material-symbols-outlined text-secondary text-title-lg" aria-hidden="true">
                calendar_today
              </span>
            </div>
            <span className="font-headline text-display-md text-secondary tabular-nums">
              {stats.total}
            </span>
            <span className="font-label text-label-sm text-outline">
              In-person &amp; Video combined
            </span>
          </article>

          <article className="bg-surface border border-outline-variant rounded-lg p-5 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-lg text-on-surface-variant">
                Checked-in Waiting
              </span>
              <span className="material-symbols-outlined text-primary text-title-lg" aria-hidden="true">
                how_to_reg
              </span>
            </div>
            <span className="font-headline text-display-md text-primary tabular-nums">
              {stats.checkedIn}
            </span>
            <span className="font-label text-label-sm text-outline">
              Ready for consultation
            </span>
          </article>

          <article className="bg-surface border border-outline-variant rounded-lg p-5 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-lg text-on-surface-variant">
                In Consultation
              </span>
              <span
                className="material-symbols-outlined text-status-in-consultation-text text-title-lg"
                aria-hidden="true"
              >
                medical_information
              </span>
            </div>
            <span className="font-headline text-display-md text-status-in-consultation-text tabular-nums">
              {stats.inConsult}
            </span>
            <span className="font-label text-label-sm text-outline">
              Active patient room
            </span>
          </article>

          <article className="bg-surface border border-outline-variant rounded-lg p-5 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-lg text-on-surface-variant">
                Completed Today
              </span>
              <span className="material-symbols-outlined text-tertiary text-title-lg" aria-hidden="true">
                task_alt
              </span>
            </div>
            <span className="font-headline text-display-md text-tertiary tabular-nums">
              {stats.completed}
            </span>
            <span className="font-label text-label-sm text-outline">
              Visit notes finalized
            </span>
          </article>
        </section>

        {/* Morning Slots Strip */}
        <section
          className="bg-surface border border-outline-variant rounded-lg p-4 shadow-sm flex flex-wrap items-center justify-between gap-3"
          aria-label="Morning appointment slots"
        >
          <span className="font-label text-label-lg text-secondary">
            Morning Slots (09:00 – 12:30)
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {MORNING_SLOTS.map((slot) => {
              const isUsed = bookedSlotsSet.has(slot);
              return (
                <span
                  key={slot}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-mono text-mono-md tabular-nums ${
                    isUsed
                      ? 'bg-primary-container text-on-primary-container border border-primary'
                      : 'bg-surface-container-low text-on-surface-variant border border-outline-variant'
                  }`}
                >
                  {slot}
                </span>
              );
            })}
          </div>
        </section>

        {/* Live Status Update Form (Backend-driven, zero hardcoded appointments) */}
        <section className="bg-surface border border-outline-variant rounded-lg p-6 shadow-sm flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-title text-title-lg text-on-surface">
              Update Patient Appointment Status
            </h2>
            <span className="font-label text-label-sm text-on-surface-variant">
              Workflow: booked → checked-in → in-consultation → completed
            </span>
          </div>

          <form
            onSubmit={handleManualStatusSubmit}
            className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
          >
            <label className="md:col-span-6 flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">
                Appointment MongoDB ID
              </span>
              <input
                type="text"
                required
                value={appointmentIdInput}
                onChange={(e) => setAppointmentIdInput(e.target.value)}
                placeholder="Paste appointment _id (24-char ObjectId)"
                className="w-full rounded-md border-outline-variant bg-surface px-3.5 py-2 text-body-md font-mono text-on-surface focus:border-primary focus:ring-2 focus:ring-primary-container"
              />
            </label>

            <label className="md:col-span-3 flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">
                Next Status
              </span>
              <select
                value={selectedNextStatus}
                onChange={(e) => setSelectedNextStatus(e.target.value)}
                className="w-full rounded-md border-outline-variant bg-surface px-3.5 py-2 text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary-container"
              >
                <option value="checked-in">checked-in</option>
                <option value="in-consultation">in-consultation</option>
                <option value="completed">completed</option>
              </select>
            </label>

            <div className="md:col-span-3">
              <button
                type="submit"
                disabled={updatingStatus}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-secondary transition-colors duration-state-change disabled:opacity-60"
              >
                <span>{updatingStatus ? 'Updating...' : 'Update Status'}</span>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </form>
        </section>

        {/* Updated Appointments Queue Table */}
        <section className="flex flex-col gap-3">
          <h2 className="font-title text-title-lg text-on-surface">
            Session Appointment Queue
          </h2>
          <div className="w-full overflow-x-auto">
            <div className="bg-surface border border-outline-variant rounded-lg overflow-hidden shadow-sm">
              <table className="w-full text-left border-collapse min-w-[760px]">
                <thead className="bg-surface-container-low border-b border-outline-variant">
                  <tr>
                    <th className="px-5 py-3.5 text-on-surface-variant font-label text-label-sm">
                      Appt #
                    </th>
                    <th className="px-5 py-3.5 text-on-surface-variant font-label text-label-sm">
                      Date &amp; Time
                    </th>
                    <th className="px-5 py-3.5 text-on-surface-variant font-label text-label-sm">
                      Visit &amp; Fee
                    </th>
                    <th className="px-5 py-3.5 text-on-surface-variant font-label text-label-sm">
                      Status
                    </th>
                    <th className="px-5 py-3.5 text-on-surface-variant font-label text-label-sm text-right">
                      Advance Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {trackedAppointments.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-5 py-8 text-center font-body text-body-md text-on-surface-variant"
                      >
                        No appointments updated in this session yet. Enter an appointment ID above to advance its status via the API.
                      </td>
                    </tr>
                  ) : (
                    trackedAppointments.map((row) => {
                      const nextAction = NEXT_STATUS_ACTION[row.status];
                      const badgeClass =
                        STATUS_STYLES[row.status] || STATUS_STYLES.booked;
                      const isVideo = row.visitType === 'video';
                      return (
                        <tr
                          key={row._id}
                          className="hover:bg-surface-container-low transition-colors duration-state-change"
                        >
                          <td className="px-5 py-4 font-mono text-mono-md text-secondary">
                            {row.appointmentNo}
                          </td>
                          <td className="px-5 py-4 tabular-nums">
                            <div className="flex flex-col gap-0.5">
                              <span className="font-body text-body-md text-on-surface">
                                {formatDisplayDate(row.date)}
                              </span>
                              <span className="font-label text-label-lg text-secondary">
                                {row.timeSlot}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex flex-col items-start gap-1">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                                  isVideo
                                    ? 'bg-secondary-container text-on-secondary-container'
                                    : 'bg-surface-container text-on-surface-variant'
                                }`}
                              >
                                {isVideo ? 'VIDEO' : 'In-person'}
                              </span>
                              <span className="font-label text-label-sm text-primary tabular-nums">
                                {formatRupees(row.fee)}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex items-center px-3 py-1 rounded-full font-label text-label-sm ${badgeClass}`}
                            >
                              {STATUS_LABELS[row.status] || row.status}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right">
                            {nextAction ? (
                              <button
                                type="button"
                                disabled={updatingStatus}
                                onClick={() =>
                                  applyStatusUpdate(row._id, nextAction.next)
                                }
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-primary text-on-primary font-label text-label-sm hover:bg-secondary transition-colors duration-state-change disabled:opacity-60"
                              >
                                <span>{nextAction.label}</span>
                                <span
                                  className="material-symbols-outlined text-label-sm"
                                  aria-hidden="true"
                                >
                                  arrow_forward
                                </span>
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-label text-label-sm text-tertiary">
                                <span
                                  className="material-symbols-outlined text-title-md"
                                  aria-hidden="true"
                                >
                                  check_circle
                                </span>
                                <span>Done</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>

      <Footer portalLabel="Doctor Panel" />
    </div>
  );
}
