import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient from '../api/axiosClient';
import PatientNavbar from '../components/PatientNavbar';
import AppointmentCard from '../components/AppointmentCard';
import Footer from '../components/Footer';

export default function MyAppointmentsPage() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [visitFilter, setVisitFilter] = useState('All');
  const [cancellingId, setCancellingId] = useState(null);
  const [actionError, setActionError] = useState('');

  const loadAppointments = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const { data } = await axiosClient.get('/appointments/my');
      setAppointments(Array.isArray(data?.data) ? data.data : []);
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message ||
          'We encountered a connection issue reaching the clinic schedule service.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAppointments();
  }, []);

  const handleCancel = async (appointmentId) => {
    setCancellingId(appointmentId);
    setActionError('');
    try {
      const { data } = await axiosClient.patch(`/appointments/${appointmentId}/cancel`);
      const updated = data?.data;
      setAppointments((prev) =>
        prev.map((item) =>
          item._id === appointmentId
            ? { ...item, status: updated?.status || 'cancelled', isActive: false }
            : item
        )
      );
    } catch (err) {
      setActionError(
        err?.response?.data?.message || 'Unable to cancel appointment.'
      );
    } finally {
      setCancellingId(null);
    }
  };

  const filteredAppointments = useMemo(
    () =>
      appointments.filter((appt) => {
        const matchStatus = statusFilter === 'All' || appt.status === statusFilter;
        const matchVisit = visitFilter === 'All' || appt.visitType === visitFilter;
        return matchStatus && matchVisit;
      }),
    [appointments, statusFilter, visitFilter]
  );

  return (
    <div className="min-h-screen flex flex-col justify-between bg-background text-on-background">
      <PatientNavbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 flex flex-col gap-6">
        {/* Page Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg text-secondary">
              My Appointments
            </h1>
            <p className="font-body text-body-lg text-on-surface-variant">
              Track upcoming visits, view consultation fees in ₹, or cancel booked slots.
            </p>
          </div>
          <Link
            to="/book"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-lg shadow-sm hover:bg-secondary transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              calendar_add_on
            </span>
            <span>Book Appointment</span>
          </Link>
        </div>

        {/* Filters Bar */}
        <section className="bg-surface border border-outline-variant rounded-lg p-4 shadow-sm flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-4">
            <label className="flex flex-col gap-1.5 min-w-48">
              <span className="font-label text-label-sm text-on-surface-variant">
                Status Filter
              </span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-md border-outline-variant bg-surface px-3.5 py-2 text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary-container"
              >
                <option value="All">All Statuses</option>
                <option value="booked">Booked</option>
                <option value="checked-in">Checked-in</option>
                <option value="in-consultation">In-consultation</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5 min-w-48">
              <span className="font-label text-label-sm text-on-surface-variant">
                Visit Type Filter
              </span>
              <select
                value={visitFilter}
                onChange={(e) => setVisitFilter(e.target.value)}
                className="rounded-md border-outline-variant bg-surface px-3.5 py-2 text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary-container"
              >
                <option value="All">All Visit Types</option>
                <option value="in-person">In-person</option>
                <option value="video">Video</option>
              </select>
            </label>
          </div>

          <button
            type="button"
            onClick={loadAppointments}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-outline-variant bg-surface-container-low text-on-surface font-label text-label-sm hover:bg-surface-container"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              refresh
            </span>
            <span>Refresh</span>
          </button>
        </section>

        {actionError && (
          <div
            role="alert"
            className="bg-error-container border border-error rounded-lg p-4 text-on-error-container font-body text-body-md"
          >
            {actionError}
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <section
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
            aria-busy="true"
            aria-label="Loading appointments"
          >
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-4 animate-pulse"
              >
                <div className="flex justify-between items-center">
                  <div className="h-4 w-24 rounded-sm bg-surface-container" />
                  <div className="h-6 w-20 rounded-full bg-surface-container" />
                </div>
                <div className="h-5 w-44 rounded-sm bg-surface-container" />
                <div className="h-4 w-32 rounded-sm bg-surface-container-low" />
                <div className="pt-3 border-t border-outline-variant flex justify-between">
                  <div className="h-4 w-24 rounded-sm bg-surface-container-low" />
                  <div className="h-8 w-20 rounded-md bg-surface-container" />
                </div>
              </div>
            ))}
          </section>
        )}

        {/* Error State */}
        {!loading && errorMsg && (
          <section
            role="alert"
            className="bg-error-container border border-error rounded-lg p-6 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <span className="material-symbols-outlined text-error text-headline-md" aria-hidden="true">
                error
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="font-title text-title-lg text-on-error-container">
                  Unable to load appointments
                </h2>
                <p className="font-body text-body-md text-on-error-container">
                  {errorMsg}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadAppointments}
              className="px-4 py-2 rounded-md bg-error text-on-error font-label text-label-lg hover:bg-secondary transition-colors duration-state-change"
            >
              Retry
            </button>
          </section>
        )}

        {/* Appointments Grid or Empty State */}
        {!loading && !errorMsg && (
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
            {filteredAppointments.length === 0 ? (
              <div className="col-span-full bg-surface border border-outline-variant rounded-lg p-10 text-center flex flex-col items-center gap-3">
                <span className="material-symbols-outlined text-outline text-display-md" aria-hidden="true">
                  event_busy
                </span>
                <h2 className="font-title text-title-lg text-on-surface">
                  No appointments found
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  {appointments.length === 0
                    ? 'You have not booked any clinic appointments yet.'
                    : 'Try clearing your status or visit type filters.'}
                </p>
              </div>
            ) : (
              filteredAppointments.map((appt) => (
                <AppointmentCard
                  key={appt._id}
                  appointment={appt}
                  onCancel={handleCancel}
                  cancellingId={cancellingId}
                />
              ))
            )}
          </section>
        )}
      </main>

      <Footer portalLabel="Patient Portal" />
    </div>
  );
}
