import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient from '../api/axiosClient';
import PatientNavbar from '../components/PatientNavbar';
import Footer from '../components/Footer';
import {
  MORNING_SLOTS,
  formatDisplayDate,
  formatRupees,
  getTodayYmd,
} from '../utils/formatters';

export default function BookAppointmentPage() {
  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [doctorLoadError, setDoctorLoadError] = useState('');

  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [date, setDate] = useState(() => getTodayYmd());
  const [timeSlot, setTimeSlot] = useState('09:30');
  const [visitType, setVisitType] = useState('in-person');

  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [confirmedAppt, setConfirmedAppt] = useState(null);

  const fetchDoctors = async () => {
    setLoadingDoctors(true);
    setDoctorLoadError('');
    try {
      const { data } = await axiosClient.get('/doctors');
      const list = data?.data || [];
      setDoctors(list);
      const firstAvailable = list.find((d) => d.isAvailable) || list[0];
      if (firstAvailable && !selectedDoctorId) {
        setSelectedDoctorId(firstAvailable._id);
      }
    } catch (err) {
      setDoctorLoadError(
        err?.response?.data?.message || 'Unable to load clinic specialists.'
      );
    } finally {
      setLoadingDoctors(false);
    }
  };

  useEffect(() => {
    fetchDoctors();
  }, []);

  const selectedDoctor = useMemo(
    () => doctors.find((d) => d._id === selectedDoctorId) || null,
    [doctors, selectedDoctorId]
  );

  const baseFee = selectedDoctor ? selectedDoctor.consultationFee : 0;
  const isVideo = visitType === 'video';
  const payableFee = isVideo ? Math.round(baseFee * 0.8) : baseFee;
  const discountAmount = baseFee - payableFee;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedDoctor) return;
    setBookingError('');
    setConfirmedAppt(null);
    setSubmitting(true);

    try {
      const { data } = await axiosClient.post('/appointments', {
        doctorId: selectedDoctor._id,
        date,
        timeSlot,
        visitType,
      });

      setConfirmedAppt({
        appointmentNo: data.appointmentNo || data.data?.appointmentNo,
        doctorName: selectedDoctor.name,
        specialization: selectedDoctor.specialization,
        date,
        timeSlot,
        visitType,
        fee: data.data?.fee ?? payableFee,
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const serverData = err?.response?.data;
      const details = Array.isArray(serverData?.details)
        ? serverData.details.join(' · ')
        : '';
      setBookingError(
        details || serverData?.message || 'Unable to book appointment.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-background text-on-background">
      <PatientNavbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 flex flex-col gap-8">
        {/* Page Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg text-secondary">
              Book an Appointment
            </h1>
            <p className="font-body text-body-lg text-on-surface-variant">
              Choose a specialist, select a morning clinic slot, and pick in-person or video consultation.
            </p>
          </div>
          <Link
            to="/appointments"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-surface border border-outline-variant text-secondary font-label text-label-lg hover:bg-surface-container-low transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              event_note
            </span>
            <span>View My Appointments</span>
          </Link>
        </div>

        {/* Confirmation Banner */}
        {confirmedAppt && (
          <div className="bg-tertiary-container border border-tertiary rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span
                className="material-symbols-outlined text-tertiary text-headline-md"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                check_circle
              </span>
              <div className="flex flex-col gap-0.5">
                <h2 className="font-title text-title-lg text-on-tertiary-container">
                  Appointment Confirmed
                </h2>
                <p className="font-body text-body-md text-on-tertiary-container">
                  {confirmedAppt.appointmentNo} with {confirmedAppt.doctorName} (
                  {confirmedAppt.specialization}) on{' '}
                  {formatDisplayDate(confirmedAppt.date)} at {confirmedAppt.timeSlot} —{' '}
                  {confirmedAppt.visitType === 'video' ? 'Video' : 'In-person'} (
                  {formatRupees(confirmedAppt.fee)}).
                </p>
              </div>
            </div>
            <Link
              to="/appointments"
              className="px-4 py-2 rounded-md bg-tertiary text-on-tertiary font-label text-label-lg hover:bg-primary transition-colors duration-state-change"
            >
              Go to My Appointments
            </Link>
          </div>
        )}

        {/* Booking Error Banner */}
        {bookingError && (
          <div
            role="alert"
            className="bg-error-container border border-error rounded-lg p-4 flex items-center gap-3 text-on-error-container"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              error
            </span>
            <span className="font-body text-body-md">{bookingError}</span>
          </div>
        )}

        {/* Two-Column Booking Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 7 cols */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {/* Available Specialists Directory */}
            <section className="bg-surface border border-outline-variant rounded-lg p-6 shadow-sm flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-title text-title-lg text-on-surface">
                  Available Specialists
                </h2>
                <span className="font-label text-label-sm text-primary">
                  Click a doctor to select
                </span>
              </div>

              {loadingDoctors ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-pulse">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="h-24 rounded-md bg-surface-container-low border border-outline-variant"
                    />
                  ))}
                </div>
              ) : doctorLoadError ? (
                <div className="p-4 rounded-md bg-error-container text-on-error-container flex items-center justify-between gap-3">
                  <span className="font-body text-body-md">{doctorLoadError}</span>
                  <button
                    type="button"
                    onClick={fetchDoctors}
                    className="px-3 py-1.5 rounded-md bg-error text-on-error font-label text-label-sm"
                  >
                    Retry
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {doctors.map((doc) => {
                    const isSelected = doc._id === selectedDoctorId;
                    return (
                      <button
                        key={doc._id}
                        type="button"
                        onClick={() => setSelectedDoctorId(doc._id)}
                        className={`text-left p-4 rounded-md transition-colors duration-state-change flex flex-col gap-2 ${
                          isSelected
                            ? 'border-2 border-primary bg-primary-container'
                            : 'border border-outline-variant bg-surface hover:border-primary'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={`font-title text-title-md ${
                              isSelected ? 'text-on-primary-container' : 'text-on-surface'
                            }`}
                          >
                            {doc.name}
                          </span>
                          <span className="font-title text-title-md text-primary tabular-nums">
                            {formatRupees(doc.consultationFee)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`font-body text-body-md ${
                              isSelected
                                ? 'text-on-primary-container'
                                : 'text-on-surface-variant'
                            }`}
                          >
                            {doc.specialization}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-label text-label-sm ${
                              doc.isAvailable
                                ? 'bg-tertiary-container text-on-tertiary-container'
                                : 'bg-status-cancelled-bg text-status-cancelled-text'
                            }`}
                          >
                            {doc.isAvailable ? 'Available' : 'Unavailable'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Booking Form */}
            <section className="bg-surface border border-outline-variant rounded-lg p-6 shadow-sm">
              <form onSubmit={handleSubmit} className="flex flex-col gap-5">
                <h2 className="font-title text-title-lg text-on-surface">
                  Appointment Details
                </h2>

                <label className="flex flex-col gap-1.5 w-full">
                  <span className="font-label text-label-lg text-on-surface">
                    Select Doctor
                  </span>
                  <select
                    value={selectedDoctorId}
                    onChange={(e) => setSelectedDoctorId(e.target.value)}
                    required
                    className="w-full rounded-md border-outline-variant bg-surface px-3.5 py-2.5 text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary-container transition-colors duration-state-change"
                  >
                    {doctors.map((doc) => (
                      <option key={doc._id} value={doc._id}>
                        {doc.name} — {doc.specialization} (
                        {formatRupees(doc.consultationFee)})
                        {!doc.isAvailable ? ' [Unavailable]' : ''}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1.5 w-full">
                    <span className="font-label text-label-lg text-on-surface">
                      Appointment Date
                    </span>
                    <input
                      type="date"
                      required
                      min={getTodayYmd()}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full rounded-md border-outline-variant bg-surface px-3.5 py-2.5 text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary-container transition-colors duration-state-change tabular-nums"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5 w-full">
                    <span className="font-label text-label-lg text-on-surface">
                      Time Slot
                    </span>
                    <select
                      value={timeSlot}
                      onChange={(e) => setTimeSlot(e.target.value)}
                      className="w-full rounded-md border-outline-variant bg-surface px-3.5 py-2.5 text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary-container transition-colors duration-state-change tabular-nums"
                    >
                      {MORNING_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* Visit Type */}
                <div className="flex flex-col gap-2">
                  <span className="font-label text-label-lg text-on-surface">
                    Visit Type
                  </span>
                  <div
                    className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                    role="radiogroup"
                    aria-label="Visit Type"
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={visitType === 'in-person'}
                      onClick={() => setVisitType('in-person')}
                      className={`flex items-start gap-3 p-4 rounded-md text-left transition-colors duration-state-change ${
                        visitType === 'in-person'
                          ? 'border-2 border-primary bg-primary-container'
                          : 'border border-outline-variant bg-surface hover:border-primary'
                      }`}
                    >
                      <span
                        className={`material-symbols-outlined text-headline-md ${
                          visitType === 'in-person' ? 'text-primary' : 'text-secondary'
                        }`}
                        aria-hidden="true"
                      >
                        local_hospital
                      </span>
                      <div className="flex flex-col gap-0.5">
                        <span
                          className={`font-title text-title-md ${
                            visitType === 'in-person'
                              ? 'text-on-primary-container'
                              : 'text-on-surface'
                          }`}
                        >
                          In-person
                        </span>
                        <span
                          className={`font-body text-body-md ${
                            visitType === 'in-person'
                              ? 'text-on-primary-container'
                              : 'text-on-surface-variant'
                          }`}
                        >
                          Standard clinic visit
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="radio"
                      aria-checked={visitType === 'video'}
                      onClick={() => setVisitType('video')}
                      className={`flex items-start gap-3 p-4 rounded-md text-left transition-colors duration-state-change ${
                        visitType === 'video'
                          ? 'border-2 border-primary bg-primary-container'
                          : 'border border-outline-variant bg-surface hover:border-primary'
                      }`}
                    >
                      <span
                        className={`material-symbols-outlined text-headline-md ${
                          visitType === 'video' ? 'text-primary' : 'text-secondary'
                        }`}
                        aria-hidden="true"
                      >
                        videocam
                      </span>
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-title text-title-md ${
                              visitType === 'video'
                                ? 'text-on-primary-container'
                                : 'text-on-surface'
                            }`}
                          >
                            Video
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-tertiary-container text-on-tertiary-container font-label text-label-sm">
                            80% fee
                          </span>
                        </div>
                        <span
                          className={`font-body text-body-md ${
                            visitType === 'video'
                              ? 'text-on-primary-container'
                              : 'text-on-surface-variant'
                          }`}
                        >
                          Secure telehealth call
                        </span>
                      </div>
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || !selectedDoctor}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-primary text-on-primary font-label text-label-lg shadow-sm hover:bg-secondary transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    event_available
                  </span>
                  <span>{submitting ? 'Booking...' : 'Confirm Booking'}</span>
                </button>
              </form>
            </section>
          </div>

          {/* Right 5 cols: Live Fee & Booking Summary */}
          <aside className="lg:col-span-5 flex flex-col gap-6">
            <section className="bg-surface border border-outline-variant rounded-lg p-6 shadow-sm flex flex-col gap-5">
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-outline-variant">
                <h2 className="font-title text-title-lg text-secondary">
                  Booking Summary
                </h2>
                <span
                  className={`px-3 py-1 rounded-full font-label text-label-sm ${
                    isVideo
                      ? 'bg-secondary-container text-on-secondary-container'
                      : 'bg-primary-container text-on-primary-container'
                  }`}
                >
                  {isVideo ? 'VIDEO' : 'In-person'}
                </span>
              </div>

              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-body text-body-md text-on-surface-variant">
                    Specialist
                  </span>
                  <span className="font-title text-title-md text-on-surface text-right">
                    {selectedDoctor?.name || '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-body text-body-md text-on-surface-variant">
                    Specialization
                  </span>
                  <span className="font-body text-body-md text-on-surface">
                    {selectedDoctor?.specialization || '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-body text-body-md text-on-surface-variant">
                    Date &amp; Time
                  </span>
                  <span className="font-body text-body-md text-on-surface tabular-nums">
                    {formatDisplayDate(date)} · {timeSlot}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-md bg-surface-container-low border border-outline-variant flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-body text-body-md text-on-surface-variant">
                    Standard Consultation Fee
                  </span>
                  <span className="font-body text-body-md text-on-surface tabular-nums">
                    {formatRupees(baseFee)}
                  </span>
                </div>
                {isVideo && (
                  <div className="flex items-center justify-between gap-2 text-tertiary">
                    <span className="font-body text-body-md">
                      Video Consultation (80% rate)
                    </span>
                    <span className="font-body text-body-md tabular-nums">
                      -{formatRupees(discountAmount)}
                    </span>
                  </div>
                )}
                <div className="pt-2.5 border-t border-outline-variant flex items-center justify-between gap-2">
                  <span className="font-title text-title-md text-on-surface">
                    Payable Fee
                  </span>
                  <span className="font-headline text-headline-md text-primary tabular-nums">
                    {formatRupees(payableFee)}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2.5 text-on-surface-variant">
                <span
                  className="material-symbols-outlined text-primary text-title-md mt-0.5"
                  aria-hidden="true"
                >
                  info
                </span>
                <p className="font-body text-body-md">
                  Video consultations are billed at 80% of the doctor&apos;s standard consultation fee (rounded to the nearest ₹). Free cancellation while status is Booked.
                </p>
              </div>
            </section>
          </aside>
        </div>
      </main>

      <Footer portalLabel="Patient Portal" />
    </div>
  );
}
